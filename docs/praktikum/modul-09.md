 
 # Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

**Nama/NIM :** Naufal Fakhrianto Nugroho / 105224026  
**Repositori :** https://github.com/Naufal-strong/ProjectKuliah_Tripleemat.git  
**Entitas Produk :** Target Audit Keamanan (`Target`) & Temuan Kerentanan (`Temuan`) — *Tripleemat Security Assessor*  

---

## 1. Layanan Eksternal

* **Nama Layanan:** Open-Meteo Weather Forecast API
* **URL Dokumentasi:** https://open-meteo.com/en/docs
* **Data yang Diambil:** Suhu terkini (`current=temperature_2m`) dan stempel waktu (`time`) untuk koordinat sekitar kampus Universitas Pertamina (`latitude=-6.23`, `longitude=106.78`, `timezone=Asia/Jakarta`), dipetakan ke `{ suhuC: number; waktu: string }`.
* **Ketentuan Pemakaian:** Gratis untuk penggunaan nonkomersial dan tidak memerlukan kunci API.
* **Nama *Environment Variable* (tanpa nilai rahasia):**
  * `DATABASE_URL` (koneksi PostgreSQL pengembangan di `.env.local` / uji `produk_test` di `.env.test`)
  * `CUACA_API_URL` (base URL layanan Open-Meteo; di `.env.test` diarahkan ke `https://api.open-meteo.invalid/v1/forecast` untuk mencegah panggilan jaringan asli saat uji otomatis)
  * `CUACA_API_KEY` (disediakan sebagai placeholder opsional bila beralih ke layanan eksternal berkunci)
* **Isi `.env.example` (di-commit):**
  ```env
  # Basis Data PostgreSQL 18 (Template di-commit, hanya nama variabel)
  DATABASE_URL=

  # Layanan Eksternal (Open-Meteo)
  CUACA_API_URL=
  CUACA_API_KEY=
  ```
* **Batas Waktu, Validasi, dan *Fallback* ([`lib/eksternal/cuaca.ts`](file:///c:/Users/USER%20HP/Downloads/Tugas/codeblock/Project/TriplleeeMat/tripleemat/lib/eksternal/cuaca.ts)):**
  * Dilindungi dengan `import "server-only"` agar tidak pernah terbawa ke bundel Client Component.
  * **Timeout:** `fetch(url, { signal: AbortSignal.timeout(3000) })` membatalkan permintaan jika layanan tidak menjawab dalam 3 detik (`TimeoutError`).
  * **Pemeriksaan Status & Validasi:** Memeriksa `res.ok` (karena `fetch` tidak melempar galat pada `4xx`/`5xx`), lalu memvalidasi struktur JSON respons menggunakan `SkemaCuaca.safeParse(...)` dari Zod.
  * ***Fallback*:** Seluruh kondisi gagal (timeout, status non-2xx, format berubah, atau `TypeError` jaringan/DNS) dicatat di log server (`console.error`) dan fungsi mengembalikan `null` tanpa melempar galat. Pemanggil di [`app/api/v1/cuaca/route.ts`](file:///c:/Users/USER%20HP/Downloads/Tugas/codeblock/Project/TriplleeeMat/tripleemat/app/api/v1/cuaca/route.ts) mengembalikan `503 Service Unavailable` (`application/problem+json`), sedangkan kondisi sukses dikembalikan dengan header `Cache-Control: no-store`.

### Keluaran `curl -i http://localhost:3000/api/v1/cuaca` (Kondisi `200` dan `503`)

**Kondisi Normal (`200 OK` + `cache-control: no-store`):**
```http
HTTP/1.1 200 OK
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
cache-control: no-store
content-type: application/json
Date: Sat, 05 Dec 2026 08:04:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"suhuC":31.5,"waktu":"2026-12-05T15:00"}
```

**Kondisi Layanan Gagal (`503 Service Unavailable` + `application/problem+json`, `CUACA_API_URL` ke `.invalid`):**
```http
HTTP/1.1 503 Service Unavailable
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
content-type: application/problem+json
Date: Sat, 05 Dec 2026 08:05:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"about:blank","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat."}
```
Log terminal server: `cuaca: gagal TypeError`.

---

## 2. Strategi Cache

### A. Konfigurasi `next.config.ts`
```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
```

### B. Tabel Pengelompokan Data, Profil `cacheLife`, `cacheTag`, dan Pembatalan

| Data | Kategori | Profil `cacheLife` | Nama Tag | Fungsi Pembatalan & Tempat Dipanggil |
| :--- | :--- | :--- | :--- | :--- |
| Daftar target audit publik ([`daftarTargetPublik`](file:///c:/Users/USER%20HP/Downloads/Tugas/codeblock/Project/TriplleeeMat/tripleemat/lib/layanan/target.ts)) | **Data Bersama** | `"hours"` | `"target"` | `revalidateTag("target", "max")` pada `POST`, `PATCH`, dan `DELETE` di Route Handler `/api/v1/target` dan `/api/v1/target/[id]` |
| Sesi login / identitas auditor (`app/masuk/`, cookie sesi) | **Data Per Pengguna** | *Tidak di-cache* | — | — (tidak boleh masuk cache bersama) |
| Data suhu kampus ([`KartuCuaca`](file:///c:/Users/USER%20HP/Downloads/Tugas/codeblock/Project/TriplleeeMat/tripleemat/components/KartuCuaca.tsx)) | **Dinamis / Per Permintaan** | *Tidak di-cache* | — | Dibaca saat permintaan di dalam batas `<Suspense>` |

### C. Hasil Pengamatan Empat Waktu `"Data diambil pukul … WIB"`
* **Muat awal `/target`:** `[ISI: Waktu ke-1 yang tampil pada "Data diambil pukul ... WIB"]`
* **Muat ulang 3 kali sebelum `PATCH`:** `[ISI: Konfirmasi waktu tetap sama / sebutkan waktu yang tampil]`
* **Muat ulang ke-1 setelah `PATCH /api/v1/target/scan-2026-001`:** `[ISI: Waktu ke-3 (masih data lama/stale beserta judul lama)]`
* **Muat ulang ke-2 setelah `PATCH /api/v1/target/scan-2026-001`:** `[ISI: Waktu ke-4 (data dan waktu baru tampil)]`

---

## 3. Kondisi Antarmuka

* **Kondisi Memuat (`app/target/loading.tsx` & fallback `<Suspense>`):**  
  `[ISI: Tautan/lampiran tangkapan layar kondisi memuat (skeleton / "Memuat suhu kampus…")]`
* **Kondisi Sebagian (`components/KartuCuaca.tsx` saat `CUACA_API_URL` ke `.invalid`):**  
  `[ISI: Tautan/lampiran tangkapan layar pesan peringatan amber "Data suhu kampus belum tersedia. Katalog tetap dapat digunakan." sementara daftar Target tetap tampil]`
* **Kondisi Galat (`app/target/error.tsx` saat `throw new Error("uji error.tsx")` lalu tombol `Coba lagi`):**  
  `[ISI: Tautan/lampiran tangkapan layar tampilan "Katalog gagal dimuat" dengan tombol "Coba lagi" setelah dev overlay ditutup]`

---

## 4. Pengujian API

### A. Tabel Rencana & Hasil Uji Otomatis Vitest (Acuan [`docs/api/openapi.yaml`](file:///c:/Users/USER%20HP/Downloads/Tugas/codeblock/Project/TriplleeeMat/tripleemat/docs/api/openapi.yaml))

| Endpoint | Skenario | Status Harapan (OpenAPI) | Hasil Aktual (`vitest run`) |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/target` | Daftar target sah + meta paginasi | `200` | `200` (**PASS**) |
| `GET /api/v1/target` | Query `batas=500` (> 50) | `400` (`application/problem+json`) | `400` (**PASS**) |
| `POST /api/v1/target` | Body JSON valid | `201` + header `Location` | `201` (**PASS**) |
| `POST /api/v1/target` | JSON rusak (`{rusak`) | `400` (`application/problem+json`) | `400` (**PASS**) |
| `POST /api/v1/target` | `label` kosong / `auditScope` invalid / `asvsLevel` invalid | `422` (`application/problem+json`) | `422` (**PASS**) |
| `POST /api/v1/target` | `targetUrl` duplikat | `409` (`application/problem+json`) | `409` (**PASS**) |
| `GET /api/v1/target/{id}` | Target ada (`scan-2026-001`) | `200` | `200` (**PASS**) |
| `GET /api/v1/target/{id}` | Target tidak ada (`scan-2026-999`) | `404` (`application/problem+json`) | `404` (**PASS**) |
| `GET /api/v1/target/{id}` | Format ID salah (`abc`) | `400` (`application/problem+json`) | `400` (**PASS**) |
| `PATCH /api/v1/target/{id}` | Pembaruan parsial `notes` valid | `200` | `200` (**PASS**) |
| `PATCH /api/v1/target/{id}` | Body kosong `{}` | `422` (`application/problem+json`) | `422` (**PASS**) |
| `DELETE /api/v1/target/{id}` | Hapus target tanpa `Temuan`, lalu `GET` ulang | `204`, lalu `404` | `204`, `404` (**PASS**) |
| `DELETE /api/v1/target/{id}` | Hapus ID tidak ada (`scan-2026-999`) | `404` | `404` (**PASS**) |
| `DELETE /api/v1/target/{id}` | Hapus target yang masih punya `Temuan` | `409` (`application/problem+json`) | `409` (**PASS**) |
| `GET /api/v1/target/{id}/temuan` | Target ada vs tidak ada | `200` dan `404` | `200`, `404` (**PASS**) |
| `GET /api/v1/cuaca` | Layanan normal vs gagal (`null`) | `200` (`no-store`) dan `503` (`application/problem+json`) | `200`, `503` (**PASS**) |
| `ambilCuaca` (unit + `fetch` tiruan) | Valid (`31.2`), `503`, format berubah, `TimeoutError` | Objek `Cuaca`, lalu `null` (3 kasus galat) | Semua sesuai (**PASS**) |

### B. Keluaran `npm run test:run` dan `npx @redocly/cli lint docs/api/openapi.yaml`

```text
 RUN  v5.1.2 C:/Users/USER HP/Downloads/Tugas/codeblock/Project/TriplleeeMat/tripleemat

 ✓ tests/api/target-id.test.ts (9 tests) 717ms
 ✓ tests/api/target.test.ts (8 tests) 550ms
 ✓ tests/eksternal/cuaca.test.ts (4 tests) 93ms
 ✓ tests/api/cuaca.test.ts (2 tests) 74ms

 Test Files  4 passed (4)
      Tests  23 passed (23)
   Start at  20:01:07
   Duration  6.30s
```

```text
validating docs\api\openapi.yaml...
[1] docs\api\openapi.yaml:156:7 at #/paths/~1cuaca/get/responses

Operation must have at least one `4XX` response.

docs\api\openapi.yaml: validated in 124ms

Woohoo! Your API description is valid. 🎉
You have 1 warning.
```
*(Isolasi basis data: baris pada basis data pengembangan `produk` sebelum dan sesudah uji tetap sama: `7` baris `Target`, `10` baris `Temuan`.)*

### C. Koleksi Postman
* **Tautan Koleksi Postman:** `[ISI: Tautan atau lokasi ekspor koleksi Postman yang diperbarui dengan endpoint /api/v1/cuaca]`

### D. Bukti Uji Mutasi (Sebelum dan Sesudah Dikembalikan)
Saat status validasi `POST /api/v1/target` pada `app/api/v1/target/route.ts` diubah sementara dari `422` (`galatValidasi`) menjadi `400`:
```text
 FAIL  tests/api/target.test.ts > POST /api/v1/target menolak masukan salah > label kosong -> NaN
 FAIL  tests/api/target.test.ts > POST /api/v1/target menolak masukan salah > auditScope di luar pilihan -> NaN
 FAIL  tests/api/target.test.ts > POST /api/v1/target menolak masukan salah > asvsLevel di luar pilihan -> NaN
AssertionError: expected 400 to be 422 // Object.is equality

- Expected
+ Received

- 422
+ 400

 Test Files  1 failed | 3 passed (4)
      Tests  3 failed | 20 passed (23)
```
Setelah kode dikembalikan ke `galatValidasi(hasil.error)` (terkonfirmasi bersih lewat `git diff`), `npm run test:run` kembali lulus **23/23 tests passed**.

---

## 5. Keputusan Teknis

1. **Pemilihan Profil `cacheLife("hours")`:**  
   Daftar target audit (`Target`) dibaca jauh lebih sering daripada diubah oleh auditor. Profil `"hours"` (stale 5 menit, revalidate 1 jam, expire 1 hari) menekan kueri berulang ke PostgreSQL tanpa mengorbankan kesegaran data ketika ada mutasi karena tetap dipasangkan dengan `cacheTag("target")`.
2. **Pemilihan `revalidateTag("target", "max")` daripada `revalidateTag("target", { expire: 0 })`:**  
   Pada Route Handler, profil `"max"` menerapkan pola *stale-while-revalidate* sehingga permintaan pertama pascamutasi langsung merespons cepat dengan data lama sembari memperbarui cache di latar belakang, tanpa memblokir pengguna menunggu kueri selesai. Bentuk satu argumen tidak dipakai karena sudah usang (*deprecated*), dan `updateTag` tidak dipakai karena hanya tersedia untuk Server Action.
3. **Pemilihan Teknik Tiruan (`vi.mock` vs `vi.stubGlobal`):**  
   * `vi.stubGlobal("fetch", ...)` dipakai pada `tests/eksternal/cuaca.test.ts` agar fungsi `ambilCuaca` itu sendiri tetap dieksekusi nyata (termasuk validasi Zod dan `AbortSignal.timeout`) sementara jaringan luar dipalsukan.
   * `vi.mock("@/lib/eksternal/cuaca")` dipakai pada `tests/api/cuaca.test.ts` untuk mengisolasi Route Handler `GET /api/v1/cuaca`.
   * `vi.mock("next/cache")` dan `vi.mock("server-only", () => ({}))` dipakai agar handler Route Handler dapat diuji langsung di runtime Vitest (`environment: "node"`).

---

## 6. Kendala dan Penyelesaian

1. **Konflik *Peer Dependency* `vitest@5.1.2` dengan `@types/node@^20`:**  
   * *Kendala:* `npm install -D vitest ...` sempat gagal dengan `ERESOLVE` karena `vitest@5.1.2` mendeklarasikan peer opsional `@types/node` `^22 || >=24`.  
   * *Penyelesaian:* Memasang paket pengujian menggunakan `--legacy-peer-deps` sambil mempertahankan `@types/node` proyek.
2. **Kendala Pribadi Saat Praktikum:**  
   `[ISI: Kendala pribadi yang Anda alami saat mencoba di browser/Postman/Docker, beserta cara penyelesaiannya]`

---

## 7. Catatan Pemanfaatan AI

* **Alat yang Digunakan:** Antigravity AI Assistant.
* **Ringkasan Perintah (*Prompt*) per Bagian:**
  * *Inspeksi Awal:* Mempelajari struktur proyek (`package.json`, `next.config.ts`, `prisma/schema.prisma`, `app/api/v1`, `lib/api/problem.ts`, `docs/api/openapi.yaml`, `app/target/page.tsx`) dan memetakan entitas `Target`/`Temuan`.
  * *Persiapan:* Memeriksa `npx tsc --noEmit`, memasang paket Vitest, menyiapkan `.env.test` + `db:test` untuk `produk_test`, dan memastikan `.gitignore` mengabaikan `.env.test`.
  * *Bagian 1:* Mengonfigurasi `.env.local`/`.env.example`, membuat `lib/eksternal/cuaca.ts` & `app/api/v1/cuaca/route.ts`, memperbarui `docs/api/openapi.yaml`, dan menguji `200`/`503` dengan `curl`.
  * *Bagian 2:* Membuat fungsi ter-cache `daftarTargetPublik()` di `lib/layanan/target.ts`, memperbarui `app/target/page.tsx` dengan stempel waktu WIB, menambahkan `app/target/[id]/loading.tsx`, dan memanggil `revalidateTag("target", "max")` di Route Handlers.
  * *Bagian 3:* Membuat `components/KartuCuaca.tsx`, membungkusnya dengan `<Suspense>` di `app/target/page.tsx`, memperbarui `app/target/loading.tsx`, dan membuat `app/target/error.tsx`.
  * *Bagian 4 & 5:* Menyusun `vitest.config.mts`, 4 berkas uji (`tests/api/target.test.ts`, `tests/api/target-id.test.ts`, `tests/eksternal/cuaca.test.ts`, `tests/api/cuaca.test.ts`), menjalankan uji mutasi, verifikasi akhir, dan menyusun `docs/praktikum/modul-09.md`.
* **Bagian yang Dihasilkan/Diubah dengan Bantuan AI:** Seluruh berkas konfigurasi, layanan eksternal, caching, batas loading/error, uji Vitest, pembaruan OpenAPI, dan draf dokumen teknis ini.
* **Cara Memverifikasi Mandiri:** Menjalankan `npm run test:run` (23/23 lulus), `npx tsc --noEmit`, `npm run lint`, `npx @redocly/cli lint docs/api/openapi.yaml`, memeriksa jumlah baris basis data pengembangan sebelum & sesudah uji, serta melakukan uji mutasi dan pengamatan langsung di browser/Postman.
