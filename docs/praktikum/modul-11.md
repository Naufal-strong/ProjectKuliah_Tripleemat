# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web

Nama/NIM   : Naufal Fakhrianto Nugroho / 105224026  
Repositori : https://github.com/Naufal-strong/ProjectKuliah_Tripleemat.git  
Produk     : Tripleemat Security Assessor (entitas utama `Target` dan `Temuan`)

---

## 1. Pernyataan Batas Etis dan Lingkungan Uji

1. **Target Pengujian:** Aplikasi web lokal Tripleemat Security Assessor pada `http://localhost:3000` menggunakan basis data PostgreSQL lokal. Pengujian **hanya** dilakukan pada lingkungan lokal yang dimiliki dan dikelola sendiri — tidak menyentuh server publik, domain pihak ketiga, atau infrastruktur produksi.
2. **Versi Perangkat Lunak (terverifikasi):**
   - Node.js: `v26.7.0`
   - Next.js: `16.4.0`
   - Better Auth: `1.7.30`
   - Prisma Client (`@prisma/client`): `7.10.1`
3. **Akun dan Data Uji Sintetis:** Seluruh akun menggunakan domain non-publik `@contoh.test` (`ani@contoh.test`, `budi@contoh.test`, `admin@contoh.test`) dan tidak menggunakan data pribadi atau kredensial asli.
4. **Isolasi Artefak Sensitif:** Direktori `.lab/` (tempat penyimpanan cookie sesi `curl` seperti `.lab/budi.txt`) telah ditambahkan ke `.gitignore` (baris 53) dan diverifikasi dengan `git check-ignore -v .lab/`.

---

## 2. Matriks Akses dan Uji Akses Tidak Sah

### Matriks Akses Peran (`Target`, `Temuan`, dan `User`)

| Aksi / Endpoint | Tamu (tanpa sesi) | `PENGGUNA` (pemilik) | `PENGGUNA` (bukan pemilik) | `ADMIN` |
| --- | :---: | :---: | :---: | :---: |
| `GET /api/v1/target` (daftar & cari `?q=`) | `200` (daftar publik) | `200` | `200` | `200` |
| `GET /api/v1/target/[id]` | `401` | `200` | `404` | `200` |
| `PATCH /api/v1/target/[id]` | `401` | `200` | `404` (+ log `akses_ditolak`) | `200` |
| `DELETE /api/v1/target/[id]` | `401` | `204` | `404` | `204` |
| `GET /api/v1/pengguna` | `401` | `403` | `403` | `200` |

### Uji Akses Tidak Sah (IDOR `PATCH /api/v1/target/[id]`)

- **Sebelum Mitigasi (Simulasi Rentan):**
  - Jika handler hanya memeriksa `ambilSesi()` tanpa filter `pemilikId`, pengguna `PENGGUNA` (`budi@contoh.test`) dapat memodifikasi `Target` milik `ani@contoh.test` dengan status `200 OK`.
  - Bukti `curl` sebelum mitigasi: `[ISI: tempel keluaran curl PATCH Budi ke target Ani sebelum mitigasi dari docs/bukti/a01-sebelum.txt setelah server & PostgreSQL lokal dijalankan]`
- **Sesudah Mitigasi (`app/api/v1/target/[id]/route.ts`):**
  - Validasi `id` (`z.coerce.number().int().positive()`) dan body ketat menggunakan `skemaTargetUbah` (`z.strictObject` di `lib/skema/target.ts`), mengembalikan `422` jika payload tidak valid.
  - Penegakan kepemilikan dan peran: `const cakupan = p.peran === "ADMIN" ? {} : { pemilikId: p.id };` menggunakan `prisma.target.updateMany({ where: { id: idResult.data, ...cakupan }, data: bodyResult.data })`.
  - Jika `count === 0`, mencatat kejadian `akses_ditolak` melalui `catatKejadian()` (`lib/log-keamanan.ts`) dan mengembalikan `404 Not Found` agar keberadaan `Target` milik pengguna lain tidak bocor.
  - Bukti `curl` sesudah mitigasi: `[ISI: tempel keluaran curl PATCH Budi ke target Ani sesudah mitigasi (404) serta verifikasi Ani dan Admin (200) dari docs/bukti/a01-sesudah.txt]`

### Hasil Uji Regresi Otomatis (`npx vitest run tests/api/target-idor.test.ts`)

```text
 ✓ tests/api/target-idor.test.ts (3 tests)
   ✓ PATCH /api/v1/target/[id] — Uji IDOR (A01) > mengembalikan 401 ketika tidak ada sesi
   ✓ PATCH /api/v1/target/[id] — Uji IDOR (A01) > mengembalikan 404 saat PENGGUNA (Budi) mencoba mengubah target milik Ani dan memfilter pemilikId
   ✓ PATCH /api/v1/target/[id] — Uji IDOR (A01) > mengembalikan 200 saat ADMIN mengubah target milik Ani tanpa pembatasan pemilikId

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

---

## 3. Analisis dan Mitigasi Injection (A05)

### A. SQL Injection (Pencarian `GET /api/v1/target?q=`)

1. **Kondisi Rentan (simulasi):** Penggunaan `prisma.$queryRawUnsafe` dengan interpolasi string langsung `'%${q}%'` memungkinkan injeksi payload seperti `%' OR 1=1-- ` untuk membocorkan seluruh baris di tabel `Target`.
   - Bukti `curl` sebelum mitigasi: `[ISI: tempel keluaran curl GET /api/v1/target?q=%27%20OR%201%3D1--%20 sebelum mitigasi dari docs/bukti/a05-sql-sebelum.txt]`
2. **Mitigasi yang Diterapkan (`lib/skema/target.ts`, `lib/layanan/target.ts`, `app/api/v1/target/route.ts`):**
   - Menambahkan validasi query `q: z.string().trim().max(50, "Kata kunci pencarian maksimal 50 karakter").optional()` pada `skemaKueriTarget`.
   - Mengimplementasikan fungsi `cariTarget(q)` menggunakan query builder berparameter `prisma.target.findMany` dengan filter `contains: q, mode: "insensitive"` serta pembatasan `take: 50` (dan alternatif `cariTargetRaw(q)` menggunakan tagged template `prisma.$queryRaw` yang aman dari injeksi).
   - Bukti `curl` sesudah mitigasi: `[ISI: tempel keluaran curl payload yang sama sesudah mitigasi dari docs/bukti/a05-sql-sesudah.txt]`

### B. Stored XSS (`app/target/[id]/page.tsx`)

1. **Kondisi Rentan (simulasi):** Merender `target.notes` menggunakan `dangerouslySetInnerHTML` memungkinkan skrip yang tersimpan pada kolom catatan (`notes`) dieksekusi di browser saat halaman detail dibuka.
   - Tangkapan layar sebelum mitigasi (`http://localhost:3000/target/scan-2026-001`): dialog `alert('XSS ' + document.domain)` dengan teks `XSS localhost` muncul dan elemen `<img>` rusak terender di kartu catatan.
     ![Bukti Stored XSS Sebelum Mitigasi](../bukti/a05-xss-sebelum.png)
2. **Mitigasi yang Diterapkan:**
   - Menghapus `dangerouslySetInnerHTML` dan merender catatan sebagai teks biasa melalui React JSX: `<p className="text-xs whitespace-pre-line text-slate-400"><strong className="text-slate-300">Catatan Auditor:</strong> {target.notes}</p>`.
   - Tangkapan layar sesudah mitigasi: tidak ada dialog `alert` yang muncul; payload `<img src=x onerror="alert('XSS ' + document.domain)">` tampil sebagai teks biasa yang ter-escape.
     ![Bukti Stored XSS Sesudah Mitigasi](../bukti/a05-xss-sesudah.png)
3. **Verifikasi Kebersihan Kode (`git grep -n "dangerouslySetInnerHTML\|queryRawUnsafe"`):**
   - Hasil pemeriksaan menunjukkan `queryRawUnsafe` bernilai nihil di seluruh repositori, dan `dangerouslySetInnerHTML` hanya tersisa pada `app/layout.tsx:53` untuk skrip statis pencegah FOUC (*theme initialization*) yang tidak menerima input pengguna.

---

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

1. **Header Keamanan dan CSP (`next.config.ts`, `scripts/cek-header.mjs`):**
   - `[ISI: dokumentasikan konfigurasi headers() di next.config.ts dan keluaran node scripts/cek-header.mjs setelah Bagian 3 Modul 11 dikerjakan]`
2. **Audit Dependensi (`npm audit`):**
   - `[ISI: tempel ringkasan keluaran npm audit (jumlah kerentanan per tingkat keparahan dan tindak lanjut) setelah Bagian 3 Modul 11 dikerjakan]`
3. **Pemeriksaan Kebocoran Rahasia di Git (`git ls-files | findstr /i "\.env"`):**
   - Terverifikasi hanya berkas `.env.example` yang terlacak di Git; `.env`, `.env.local`, `.env.test`, dan `.lab/` tidak ikut terlacak.

---

## 5. Autentikasi dan Log (A07, A09)

1. **Rate Limiting Autentikasi (`lib/auth.ts`):**
   - `[ISI: dokumentasikan konfigurasi rateLimit pada betterAuth dan hasil pengujian 8 percobaan login berturut-turut sebelum & sesudah mitigasi (status 429) setelah Bagian 4 Modul 11 dikerjakan]`
2. **Logging Kejadian Keamanan Terstruktur (`lib/log-keamanan.ts`):**
   - Fungsi `catatKejadian(kejadian, detail)` mengeluarkan log JSON terstruktur ke `console.warn` (untuk `akses_ditolak`, `login_gagal`) atau `console.info` (untuk `login_berhasil`, `ubah_peran`), dilengkapi `samarkanEmail()` untuk menyamarkan alamat email.
   - **Contoh baris log JSON `akses_ditolak` yang diamati saat pengujian `tests/api/target-idor.test.ts`:**
     ```json
     {"waktu":"2026-12-19T01:47:16.709Z","kejadian":"akses_ditolak","userId":"u-budi","targetId":1,"rute":"PATCH /api/v1/target/[id]"}
     ```
   - **Data yang sengaja tidak dicatat:** Kata sandi (plain maupun hash), cookie sesi (`better-auth.session_token`), token rahasia (`BETTER_AUTH_SECRET`), dan alamat email mentah.

---

## 6. Ringkasan Risiko

Rujukan daftar kontrol dan matriks akses proyek: [docs/keamanan.md](../keamanan.md).

| Kategori OWASP Top 10:2025 | Status Mitigasi | Kontrol yang Diterapkan / Risiko Tersisa |
| --- | --- | --- |
| **A01 — Broken Access Control** | Selesai (Kode & Unit Test) | Filter kepemilikan `pemilikId` / `ADMIN` via `updateMany` + respons `404` + log `akses_ditolak` (`tests/api/target-idor.test.ts`: 3/3 lulus). Tinggal bukti `curl` live. |
| **A02 — Security Misconfiguration** | Belum / Sebagian | Penambahan header keamanan & CSP pada `next.config.ts` serta verifikasi `scripts/cek-header.mjs` belum dikerjakan (Bagian 3). |
| **A03 — Software Supply Chain Failures** | Belum / Sebagian | Audit dependensi (`npm audit`) belum dijalankan dan dicatat (Bagian 3). |
| **A05 — Injection** | Selesai (Kode, `git grep`, & Screenshot XSS) | Validasi Zod `q.max(50)`, query builder berparameter `prisma.target.findMany`, penghapusan `dangerouslySetInnerHTML` untuk data pengguna, dan bukti screenshot XSS sebelum & sesudah (`docs/bukti/a05-xss-*.png`). Tinggal bukti `curl` SQL Injection live. |
| **A07 — Authentication Failures** | Belum / Sebagian | Konfigurasi `rateLimit` Better Auth dan uji brute-force `429` belum dikerjakan (Bagian 4). |
| **A09 — Security Logging & Alerting Failures** | Sebagian | `lib/log-keamanan.ts` (`catatKejadian` + `samarkanEmail`) sudah aktif pada `akses_ditolak`; hook `login_gagal`/`login_berhasil` di `lib/auth.ts` belum dikerjakan (Bagian 4). |

---

## 7. Catatan Pemanfaatan AI

- **Alat yang digunakan:** Antigravity AI Assistant.
- **Perintah utama yang digunakan:**
  - Persiapan cabang, direktori `.lab/` & `docs/bukti/`, serta verifikasi versi paket (`Node.js`, `Next.js`, `Better Auth`, `Prisma`).
  - Implementasi mitigasi A01 IDOR pada `app/api/v1/target/[id]/route.ts`, logging `lib/log-keamanan.ts`, dan uji otomatis Vitest `tests/api/target-idor.test.ts`.
  - Implementasi mitigasi A05 SQL Injection (`lib/skema/target.ts`, `lib/layanan/target.ts`, `app/api/v1/target/route.ts`) dan Stored XSS (`app/target/[id]/page.tsx`).
  - Penyusunan draf Dokumen Teknis `docs/praktikum/modul-11.md` sesuai templat Modul 11.
- **Cara verifikasi keluaran AI:**
  1. Pemeriksaan tipe TypeScript (`npx tsc --noEmit`) dan linter (`npm run lint`) setelah setiap perubahan kode — keduanya lulus tanpa galat.
  2. Eksekusi langsung uji regresi Vitest (`npx vitest run tests/api/target-idor.test.ts` -> 3 passed).
  3. Pencarian pola berbahaya di seluruh repositori (`git grep -n "dangerouslySetInnerHTML\|queryRawUnsafe"`).
  4. Audit keterlacakan berkas sensitif (`git ls-files | findstr /i "\.env"` dan `git check-ignore -v .lab/`).
