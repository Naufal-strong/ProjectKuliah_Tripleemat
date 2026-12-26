# Dokumentasi Keamanan Aplikasi — Tripleemat Security Assessor (`v0.3`)

## 1. Autentikasi dan Manajemen Sesi

- **Mekanisme:** Email dan kata sandi melalui **Better Auth** (`lib/auth.ts`) dengan hashing lambat bawaan (`scrypt`), panjang kata sandi 8–128 karakter.
- **Sesi & Cookie:** Sesi disimpan di basis data PostgreSQL (`session` table) dan dikirim melalui cookie `HttpOnly` + `SameSite=Lax`.
- **Proteksi Eskalasi Peran:** Kolom `user.additionalFields.role` disetel `defaultValue: "PENGGUNA"` dan `input: false`, sehingga payload pendaftaran tidak dapat menyuntikkan peran `"ADMIN"`.
- **Penegakan Berlapis di Server:**
  - `proxy.ts` melakukan pengalihan optimistik ke `/masuk` untuk rute `/dasbor/:path*` dan `/admin/:path*`.
  - `lib/dal.ts` (`ambilSesi()`, `sesiWajib()`) memverifikasi sesi aktual di sisi server pada setiap Server Component, Server Action, dan Route Handler.

---

## 2. Matriks Akses dan Kepemilikan

Izin yang tidak tercantum ditolak (**deny by default**, `lib/otorisasi.ts`).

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
| `pengguna:lihat` | Tidak | Tidak | Ya | Hanya ADMIN (`GET /api/v1/pengguna`). |
| `pengguna:ubah-peran` | Tidak | Tidak | Ya | Hanya operasi administratif. |
| `master-key:baca` | Tidak | Tidak | Tidak | Tidak tersedia melalui halaman/API publik. |

### Aturan Kepemilikan & Kode Penolakan
- Selain `ADMIN`, seluruh query mutasi/baca `Target` memakai filter `pemilikId` dari sesi (`cakupanTarget(p)`). Nilai `pemilikId` tidak pernah diterima dari input pengguna.
- `401 Unauthorized`: tidak ada sesi valid.
- `403 Forbidden`: sesi valid, tetapi peran tidak memiliki izin.
- `404 Not Found`: objek tidak ada atau berada di luar cakupan kepemilikan (mencegah kebocoran keberadaan objek milik pengguna lain).

---

## 3. Pemetaan Risiko OWASP Top 10:2025 dan Mitigasi

| Kategori OWASP Top 10:2025 | Ancaman pada Produk | Kontrol Mitigasi | Bukti Implementasi |
| --- | --- | --- | --- |
| **A01 — Broken Access Control** | Pengguna `PENGGUNA` membaca, mengubah, atau menghapus `Target` milik pengguna lain (IDOR) atau mengakses daftar pengguna. | Filter `pemilikId` di DAL (`lib/layanan/target.ts`), `updateMany`/`deleteMany` dengan `cakupan`, pemeriksaan `ambilSesi()` & `boleh()` di Route Handler + Server Action, respons `404`. | `lib/otorisasi.test.ts` (8/8 lulus), `tests/integrasi/dal-target.test.ts` (3/3 lulus). |
| **A02 — Security Misconfiguration** | Kebocoran informasi stack (`X-Powered-By`), ketiadaan header CSP/keamanan, atau `.env` terbaca publik. | Konfigurasi `poweredByHeader: false` & security headers di `next.config.ts`; secrets di `.env` / `.env.local` (diabaikan `.gitignore`). | [next.config.ts](../next.config.ts), [.env.example](../.env.example). |
| **A03 — Software Supply Chain Failures** | Dependensi `npm` rentan atau kebocoran secret dalam riwayat Git. | Pemindaian `npm audit` dan pemindaian riwayat penuh Git menggunakan `gitleaks` (0 kebocoran). | [audit-modul-12.txt](./bukti/audit-modul-12.txt), [gitleaks.json](../security/gitleaks.json). |
| **A05 — Injection** | SQL Injection pada pencarian `?q=` dan Stored XSS pada kolom catatan auditor (`Target.notes`). | Validasi Zod (`q.trim().max(50)`), query terparameter `prisma.target.findMany`, rendering teks JSX `{target.notes}` tanpa `dangerouslySetInnerHTML`. | [a05-xss-sebelum.png](./bukti/a05-xss-sebelum.png), [a05-xss-sesudah.png](./bukti/a05-xss-sesudah.png), [modul-11.md](./praktikum/modul-11.md). |
| **A07 — Authentication Failures** | Tebak kata sandi (*brute force*) dan injeksi peran `ADMIN` saat registrasi. | Hashing `scrypt` (8–128 karakter), `input: false` pada kolom `role`, `rateLimit` pada `/sign-in/email`, pesan galat netral saat login gagal. | [lib/auth.ts](../lib/auth.ts), [app/(auth)/actions.ts](../app/%28auth%29/actions.ts). |
| **A09 — Security Logging & Alerting Failures** | Upaya akses tidak sah dan kegagalan login tidak tercatat untuk investigasi. | Logging JSON terstruktur melalui `catatKejadian()` (`akses_ditolak`, `login_gagal`) dengan email disamarkan `samarkanEmail()`, tanpa kata sandi/cookie. | [lib/log-keamanan.ts](../lib/log-keamanan.ts). |

---

## 4. Laporan Pengujian Keamanan & API

Seluruh pengujian menggunakan data sintetis (`@contoh.test` dan `scan-2026-*`), dijalankan terhadap basis data uji terpisah.

### Hasil Eksekusi Vitest (`npx vitest run` — 26 Desember 2026)
- **Status:** **7 file uji lulus (31/31 test lulus, 0 gagal)**.

| Berkas Uji | Cakupan Skenario | Hasil |
| --- | --- | --- |
| `lib/otorisasi.test.ts` (8 uji) | Pemeriksaan izin `PENGGUNA` vs `ADMIN` (*deny-by-default*) dan `cakupan` kepemilikan. | Lulus (8/8) |
| `tests/integrasi/dal-target.test.ts` (3 uji) | Isolasi query DAL `daftarTargetMilik` agar hanya mengembalikan target milik pemanggil. | Lulus (3/3) |
| `lib/eksternal/cuaca.test.ts` (4 uji) | Layanan eksternal Open-Meteo: respons valid, status 500, format berubah, dan timeout. | Lulus (4/4) |
| `lib/problem.test.ts` (4 uji) | Format galat standar RFC 9457 (`application/problem+json`) untuk 400/401/403/404/422/503. | Lulus (4/4) |
| `lib/skema.test.ts` (5 uji) & `lib/skema-temuan.test.ts` (4 uji) | Validasi masukan Zod untuk `Target` dan `Temuan` (penolakan payload tidak valid). | Lulus (9/9) |
| `lib/layanan/target.test.ts` (3 uji) | Layanan data & caching `Target`. | Lulus (3/3) |

### Skenario Kontrol Akses Utama
1. **Tanpa Sesi (Tamu) → `/api/v1/target/[id]`, `/api/v1/pengguna`, `/dasbor`:** Ditolak dengan `401 Unauthorized` (API) atau redirect ke `/masuk` (halaman).
2. **Peran Tidak Sesuai (`PENGGUNA` → `GET /api/v1/pengguna`):** Ditolak dengan `403 Forbidden`.
3. **Kepemilikan Objek (`PENGGUNA` Budi → `Target` milik Ani):** Ditolak dengan `404 Not Found` (mencegah enumerasi ID target pengguna lain) dan dicatat pada log `akses_ditolak`.

---

## 5. Keterbatasan Implementasi dan Risiko Residual (Menuju Final Project `v1.0`)

1. **HSTS pada Reverse Proxy Produksi:** Header `Strict-Transport-Security` dipasang pada lapisan *reverse proxy* HTTPS ([Caddyfile](../Caddyfile)), belum aktif saat pengembangan HTTP lokal di `localhost:3000`.
2. **Rate Limiter In-Memory:** Penyimpanan batas laju login bawaan masih di memori lokal proses Node.js; jika aplikasi di-scale ke banyak instance pada `v1.0`, perlu dipindahkan ke penyimpanan terpusat (mis. Redis).
3. **Pengujian E2E Penuh:** Suite Playwright (`e2e/`) dan pengujian endpoint live memerlukan server lokal + PostgreSQL uji aktif saat dijalankan pada tahap CI/CD Final Project.
4. **Pembaruan Versi Framework:** Next.js `16.4.0` pada lingkungan ini memiliki rekomendasi pembaruan keamanan ke versi patch terbaru yang akan ditindaklanjuti sebelum rilis `v1.0`.
