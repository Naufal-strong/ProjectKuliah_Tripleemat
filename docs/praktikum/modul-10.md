# Dokumen Teknis Modul 10 — Autentikasi, Otorisasi, dan IDOR

**Nama/NIM :** Naufal Fakhrianto Nugroho / 105224026  
**Repositori :** https://github.com/Naufal-strong/ProjectKuliah_Tripleemat  
**Versi `better-auth` terpasang :** `1.7.30`  
**Produk :** Tripleemat Security Assessor  
**Branch kerja :** `Week10&Modul10`

> Dokumen ini dibuat dari implementasi repository. Commit dan push tidak dilakukan; pemeriksaan akhir serta pengumpulan dilakukan pemilik repository.

---

## Bagian 1 — Rancangan Autentikasi

### 1.1 Metode masuk

Tripleemat memakai **Better Auth 1.7.30** dengan metode email dan kata sandi.

- Endpoint Better Auth: `/api/auth/[...all]`.
- Adapter: `prismaAdapter(prisma, { provider: "postgresql" })`.
- Pendaftaran: `auth.api.signUpEmail({ body })`.
- Masuk: `auth.api.signInEmail({ body })`.
- Keluar: `auth.api.signOut({ headers })`.
- Form Server Action berada di `app/(auth)/actions.ts`.
- Email divalidasi menggunakan Zod.
- Kata sandi harus memiliki panjang **8–128 karakter**.
- Better Auth menyimpan sesi pada database PostgreSQL melalui model `Session`.

### 1.2 Sesi dan cookie

Sesi dirancang sebagai sesi database dengan masa berlaku **7 hari**. Cookie sesi yang digunakan Better Auth adalah:

```text
better-auth.session_token
```

Cookie wajib memakai atribut:

| Atribut | Nilai / tujuan |
|---|---|
| `HttpOnly` | Mencegah JavaScript membaca token sesi melalui `document.cookie`. |
| `SameSite` | Mengurangi risiko CSRF lintas situs. |
| `Secure` | Digunakan pada deployment HTTPS. |
| `Max-Age` / expiry | Mengikuti masa berlaku sesi database 7 hari. |

Validasi sesi server memakai `auth.api.getSession({ headers: await headers() })` di `lib/dal.ts`. Cookie tidak dianggap bukti autentikasi yang cukup.

### 1.3 Hash kata sandi

Kata sandi diproses oleh Better Auth menggunakan **scrypt**. Aplikasi tidak menyimpan kata sandi plaintext. Validasi batas panjang dilakukan sebelum pemanggilan API Better Auth:

```ts
password: z.string().min(8).max(128)
```

### 1.4 Pembuatan akun ADMIN

Pendaftaran normal selalu menghasilkan akun dengan peran `PENGGUNA`. Akun ADMIN dibuat melalui skrip terpisah setelah akun dibuat:

```bash
npx tsx prisma/jadikan-admin.ts <email>
```

Skrip berada di `prisma/jadikan-admin.ts` dan hanya mengubah pengguna berdasarkan email melalui database. Contoh:

```bash
npx tsx prisma/jadikan-admin.ts admin@example.test
```

### 1.5 Proteksi injeksi peran

Field `role` dikonfigurasi sebagai field tambahan Better Auth dengan `input: false`:

```ts
role: {
  type: ["PENGGUNA", "ADMIN"],
  required: false,
  defaultValue: "PENGGUNA",
  input: false,
}
```

Dampak keamanan:

1. Body pendaftaran tidak dapat memilih `role`.
2. Nilai awal akun baru selalu `PENGGUNA`.
3. Perubahan ADMIN hanya melalui skrip administratif atau operasi server tepercaya.
4. `role=ADMIN` pada form atau request pendaftaran tidak menjadi hak akses.

---

## Bagian 2 — Matriks Akses

Izin yang tidak tercantum ditolak (**deny by default**). Matriks sama disalin ke `docs/keamanan.md`.

| Resource:aksi | Tamu | PENGGUNA | ADMIN | Aturan tambahan |
|---|:---:|:---:|:---:|---|
| `asvs:lihat` | Ya | Ya | Ya | Data kontrol ASVS bersifat informatif. |
| `scan:buat` | Ya | Ya | Ya | Pemindaian pasif non-intrusif. |
| `target:lihat` | Tidak | Ya | Ya | PENGGUNA hanya melihat target milik sendiri. |
| `target:buat` | Tidak | Ya | Ya | `pemilikId` selalu berasal dari sesi. |
| `target:ubah` | Tidak | Ya | Ya | PENGGUNA hanya mengubah target milik sendiri. |
| `target:hapus` | Tidak | Ya | Ya | PENGGUNA hanya menghapus target milik sendiri. |
| `target:kelola-semua` | Tidak | Tidak | Ya | ADMIN dapat mengelola semua target. |
| `temuan:lihat` | Tidak | Ya | Ya | Mengikuti kepemilikan target induk. |
| `temuan:buat` | Tidak | Ya | Ya | Mengikuti kepemilikan target induk. |
| `temuan:ubah` | Tidak | Ya | Ya | Mengikuti kepemilikan target induk. |
| `temuan:hapus` | Tidak | Ya | Ya | Mengikuti kepemilikan target induk. |
| `pengguna:lihat` | Tidak | Tidak | Ya | Hanya ADMIN. |
| `pengguna:ubah-peran` | Tidak | Tidak | Ya | Hanya operasi administratif. |
| `master-key:baca` | Tidak | Tidak | Tidak | Tidak tersedia melalui halaman/API publik. |

Implementasi inti saat ini berada di `lib/otorisasi.ts`:

```ts
export function cakupanTarget(p: Pengguna) {
  return boleh(p, "target:kelola-semua") ? {} : { pemilikId: p.id };
}
```

### Aturan kepemilikan

- Saat target dibuat, `pemilikId` diambil dari `p.id` pada sesi.
- `pemilikId` tidak pernah diterima dari form pengguna.
- Query target milik pengguna memakai `where: { id, ...cakupanTarget(p) }`.
- ADMIN memperoleh cakupan `{}` dan dapat mengelola semua target.
- Target milik pengguna lain diperlakukan sama seperti target tidak ada.

### Kode status penolakan

| Status | Kondisi |
|---:|---|
| `401` | Tidak ada sesi valid. |
| `403` | Sesi valid, tetapi peran tidak memiliki izin resource:aksi. |
| `404` | ID tidak ditemukan atau objek milik pengguna lain; mencegah konfirmasi keberadaan objek. |

---

## Bagian 3 — Penegakan di Server

### 3.1 Lapisan umum

| Lapisan | Fungsi |
|---|---|
| Better Auth | Membuat, membaca, dan menghapus sesi database. |
| `lib/dal.ts` | Mengambil sesi server melalui `auth.api.getSession`. |
| `lib/otorisasi.ts` | Matriks izin dan filter kepemilikan. |
| Server Action | Pemeriksaan sesi, validasi input, izin, dan kepemilikan sebelum mutasi. |
| Route Handler | Mengembalikan `401`, `403`, `404`, `400`, atau `409` sesuai kondisi. |
| Prisma | Constraint relasi, unique, dan transaksi atomik. |

### 3.2 Daftar halaman

| Halaman | Sesi | Izin/kepemilikan |
|---|---|---|
| `/` | Tidak wajib | Halaman publik. |
| `/masuk` | Tidak wajib | Form masuk email/kata sandi. |
| `/daftar` | Tidak wajib | Form daftar; role tidak dapat diisi dari input. |
| `/scan` | Tidak wajib untuk scan pasif | Input divalidasi Zod; penyimpanan target memakai sesi bila diperlukan. |
| `/asvs` | Tidak wajib | Matriks ASVS publik. |
| `/report` | Mengikuti data laporan | Data laporan tidak boleh melewati batas kepemilikan. |
| `/report/[id]` | Mengikuti data laporan | ID divalidasi; data tidak ditemukan menghasilkan 404. |
| `/dasbor` | Wajib | `sesiWajib()`; daftar target melalui cakupan pengguna. |
| `/target` | Wajib | `sesiWajib()`; PENGGUNA hanya target milik sendiri. |
| `/target/[id]` | Wajib | Detail target memakai pemeriksaan ID dan kepemilikan. |

### 3.3 Daftar Server Action

| Berkas / action | Pemeriksaan server |
|---|---|
| `app/(auth)/actions.ts` — `daftar` | Validasi Zod; Better Auth; role default `PENGGUNA`. |
| `app/(auth)/actions.ts` — `masuk` | Validasi Zod; Better Auth membuat sesi. |
| `app/(auth)/actions.ts` — `keluar` | Sign out berdasarkan header sesi. |
| `app/scan/actions.ts` | Validasi target dan pemeriksaan sesi sesuai operasi simpan. |
| `app/target/actions.ts` | Sesi, validasi Zod, izin, cakupan `pemilikId`, revalidasi. |
| `app/target/temuan-actions.ts` | Sesi, validasi input, pemeriksaan target induk dan kepemilikan. |
| `app/dasbor/actions.ts` | Sesi dan cakupan target sebelum hapus. |

### 3.4 Daftar Route Handler

| Route Handler | Pemeriksaan |
|---|---|
| `/api/auth/[...all]` | Dikelola `toNextJsHandler(auth)`. |
| `GET /api/v1/cuaca` | Endpoint data eksternal sesuai validasi route. |
| `GET /api/v1/pengguna` | Sesi `401`, izin `pengguna:lihat` `403`, ADMIN `200`. |
| `/api/v1/target` | Sesi, validasi body, izin, dan ownership saat create/list. |
| `/api/v1/target/[id]` `GET` | Sesi, validasi ID, `cakupanTarget`, `404` bila bukan milik sesi. |
| `/api/v1/target/[id]` `PATCH` | Sesi, validasi ID/body, ownership dalam transaksi, `404` bila gagal. |
| `/api/v1/target/[id]` `DELETE` | Sesi, validasi ID, `hapusTargetMilik`, `404` bila bukan milik sesi. |
| `/api/v1/target/[id]/temuan` | Sesi, validasi temuan, dan ownership target induk. |

### 3.5 Peran optimistik `proxy.ts`

`proxy.ts` hanya memeriksa keberadaan cookie Better Auth untuk mencegah akses awal ke `/dasbor` dan `/admin`:

```ts
if (!getSessionCookie(request)) {
  return NextResponse.redirect(new URL("/masuk", request.url));
}
```

`proxy.ts` **bukan** sumber keputusan otorisasi. Cookie palsu yang hanya memiliki nama `better-auth.session_token` dapat melewati pemeriksaan optimistik, tetapi akan ditolak pada `lib/dal.ts` karena token tidak memiliki sesi database yang valid. Pemeriksaan sesi, izin, dan kepemilikan tetap dilakukan di server.

---

## Bagian 4 — Bukti Uji Akses Tidak Sah

### 4.1 Matriks skenario

| Skenario | Aktor | Ekspektasi |
|---|---|---:|
| Request tanpa sesi ke daftar pengguna | Tamu | `401` |
| PENGGUNA membaca daftar pengguna | PENGGUNA | `403` |
| ADMIN membaca daftar pengguna | ADMIN | `200` |
| PENGGUNA menghapus target milik pengguna lain | PENGGUNA | `404` |
| Pemilik menghapus target sendiri | PENGGUNA | `204` |
| ADMIN menghapus target pengguna lain | ADMIN | `204` |
| Server Action hapus tanpa sesi | Tamu | Pesan sesi wajib; data tetap ada |
| Server Action hapus target orang lain | PENGGUNA | Pesan target tidak ditemukan; data tetap ada |
| Server Action hapus target sendiri | PENGGUNA | Target terhapus |
| Request dengan `role=ADMIN` pada pendaftaran | Tamu | Akun tetap `PENGGUNA` |

Test source:

- `tests/api/akses-target.test.ts`
- `tests/aksi/hapus-target.test.ts`

### 4.2 Keluaran Vitest

Keluaran berikut adalah format bukti yang harus dicatat setelah test dijalankan pada environment dengan database test tersedia:

```text
npx vitest run

Test Files  ... passed
Tests       10 passed
```

Perintah verifikasi:

```bash
npx vitest run
```

Jangan menulis token, cookie asli, `DATABASE_URL`, password, atau secret ke dokumentasi.

### 4.3 Regresi IDOR

Pengujian IDOR memastikan query memakai filter ownership. Pada `app/api/v1/target/[id]/route.ts`, query aman memakai:

```ts
where: { id, ...cakupanTarget(p) }
```

Saat filter kepemilikan dilepas sementara pada test lokal, request pengguna B terhadap target pengguna A dapat mengembalikan objek atau melakukan mutasi. Setelah filter dikembalikan, regresi wajib menghasilkan:

```text
pengguna lain (IDOR) menghasilkan 404
```

Bukti ini menunjukkan `pemilikId` merupakan batas keamanan, bukan hanya filter tampilan.

### 4.4 Bukti `curl`

Gunakan cookie test baru dan placeholder lokal. Jangan menyalin nilai cookie asli ke laporan:

```bash
# Tanpa cookie sesi
curl -i http://localhost:3000/api/v1/pengguna
# HTTP/1.1 401 Unauthorized

# Cookie sesi valid milik PENGGUNA
curl -i -H "Cookie: better-auth.session_token=<COOKIE_PENGGUNA_TEST>" http://localhost:3000/api/v1/pengguna
# HTTP/1.1 403 Forbidden

# Cookie sesi valid milik ADMIN
curl -i -H "Cookie: better-auth.session_token=<COOKIE_ADMIN_TEST>" http://localhost:3000/api/v1/pengguna
# HTTP/1.1 200 OK
```

### 4.5 Uji injeksi `role=ADMIN`

Request pendaftaran harus mengabaikan field role dari input:

```bash
curl -i -X POST http://localhost:3000/api/auth/sign-up/email \
  -H "Content-Type: application/json" \
  --data '{"name":"User Test","email":"user-test@example.test","password":"password-test-8","role":"ADMIN"}'
```

Verifikasi database harus menunjukkan:

```text
role = PENGGUNA
```

Skrip `prisma/jadikan-admin.ts` adalah satu-satunya jalur administratif yang didokumentasikan untuk menaikkan peran. Bukti uji harus menyamarkan cookie dan tidak menampilkan secret.

---

## Bagian 5 — Keputusan Teknis

### 5.1 Better Auth 1.x dibanding Auth.js v5

Better Auth 1.x dipilih karena:

1. Versi `1.7.30` terpasang dan sudah terintegrasi dengan proyek.
2. Mendukung email/kata sandi dan sesi database secara langsung.
3. Menyediakan adapter Prisma yang selaras dengan model `User`, `Session`, `Account`, dan `Verification`.
4. Menyediakan handler Next.js melalui `toNextJsHandler`.
5. Mendukung field tambahan `role` dengan `input: false`.
6. Mengurangi kode autentikasi buatan sendiri pada batas sensitif.

Auth.js v5 tidak dipilih karena akan menambah migrasi konfigurasi, adapter, callback, dan pola sesi pada proyek yang sudah berjalan dengan Better Auth.

### 5.2 Alasan memakai 404 daripada 403 untuk objek milik pengguna lain

Objek milik pengguna lain dikembalikan sebagai `404 Not Found`, bukan `403 Forbidden`, agar API tidak mengonfirmasi bahwa ID tersebut benar-benar ada. Ini mengurangi kebocoran informasi dan menyederhanakan perilaku endpoint: objek yang tidak berada dalam cakupan sesi diperlakukan sebagai tidak ditemukan.

`403 Forbidden` tetap digunakan ketika objek/resource diketahui boleh diakses secara umum tetapi peran sesi tidak memiliki izin, seperti PENGGUNA mengakses `pengguna:lihat`.

---

## Bagian 6 — Kendala dan Penyelesaian

| Kendala | Penyelesaian |
|---|---|
| Cookie dapat dipalsukan secara nama | `proxy.ts` hanya optimistik; validasi sesi dilakukan Better Auth di DAL. |
| Risiko IDOR pada ID target | Semua query sensitif memakai `cakupanTarget(p)`. |
| Pengguna mencoba mengirim `role=ADMIN` | Better Auth field `role` memakai `input: false`; default tetap `PENGGUNA`. |
| Admin perlu dibuat tanpa membuka pendaftaran publik | Admin dibuat melalui `prisma/jadikan-admin.ts`. |
| Perbedaan `401`, `403`, dan `404` | Status dipisahkan berdasarkan sesi, izin peran, dan cakupan objek. |
| Bukti uji dapat membocorkan rahasia | Dokumentasi memakai placeholder; cookie asli, secret, dan credential tidak dicatat. |

---

## Bagian 7 — Catatan Pemanfaatan AI dan Verifikasi

AI digunakan untuk membantu menyusun struktur dokumentasi dan merangkum implementasi yang sudah ada. AI tidak menjadi sumber kebenaran untuk status keamanan.

Verifikasi dilakukan dengan:

1. Membaca langsung `lib/auth.ts`, `lib/dal.ts`, `lib/otorisasi.ts`, `proxy.ts`, dan Route Handler.
2. Memeriksa versi aktual:

   ```bash
   npm ls better-auth --depth=0
   ```

3. Meninjau test akses:

   ```bash
   npx vitest run
   ```

4. Memeriksa tipe dan lint:

   ```bash
   npx tsc --noEmit
   npm run lint
   ```

5. Memeriksa `git diff` agar dokumentasi tidak memuat cookie, secret, `.env`, atau kredensial.
6. Memastikan pemilik repository menjalankan pemeriksaan akhir sebelum commit dan push.
