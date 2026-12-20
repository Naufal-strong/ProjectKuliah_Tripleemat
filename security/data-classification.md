# Klasifikasi Data dan Perlindungan Data Pribadi — Tripleemat Security Assessor

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 2 — Pekan 10)
- **Rujukan Risiko:** [risk-register.md](./risk-register.md) (`RR-01` s.d. `RR-05`)

---

## 1. Skema Klasifikasi Data Produk

Mengacu pada **UU PDP (UU No. 27 Tahun 2022, Pasal 4)** dan **PP 33/2026**, seluruh data yang diproses oleh **Tripleemat Security Assessor** diklasifikasikan ke dalam empat kelas berikut:

| Data | Lokasi di Produk | Kelas | Jenis Data Pribadi (UU PDP) | Kontrol Minimum & ID Risiko |
| --- | --- | --- | --- | --- |
| Daftar katalog target publik (`label`, `auditScope`, `asvsLevel`) | Tabel `Target` (PostgreSQL), `GET /api/v1/target` | **Publik** | Bukan data pribadi | *Integrity*: hanya pemilik terautentikasi atau `ADMIN` yang dapat mengubah/menghapus (`RR-01`). |
| Log keamanan terstruktur (`kejadian`, `rute`, `userId`, email tersamar) | Output log JSON (`lib/log-keamanan.ts`) | **Internal** | Bukan data pribadi langsung (email disamarkan `a***@domain`) | Hanya dapat dibaca oleh administrator; dilarang mencatat kata sandi, token, atau cookie (`RR-05`). |
| Nama, email akun (`name`, `email`), email auditor (`auditorEmail`), metadata sesi (`ipAddress`, `userAgent`) | Tabel `user`, `Target`, `session` (PostgreSQL) | **Rahasia** | **Data pribadi umum** (kombinasi pengidentifikasi pengguna) | *Access control* berbasis `pemilikId` / RBAC (`lib/otorisasi.ts`), TLS 1.2/1.3 + HSTS (`Caddyfile`), backup terenkripsi, tidak diindeks publik (`RR-03`, `RR-05`). |
| Detail temuan kerentanan (`Temuan.description`, `remediation`, `Target.notes`) | Tabel `Temuan`, `Target` (PostgreSQL) | **Rahasia** | Data sensitif audit keamanan | Otorisasi kepemilikan `pemilikId` (`404` untuk akses tidak sah), sanitasi XSS di React JSX, database tidak terekspos ke luar (`RR-01`, `RR-03`). |
| Hash kata sandi (`Account.password`), token sesi (`Session.token`), `BETTER_AUTH_SECRET`, `DATABASE_URL`, file backup `.dump.age`, private key backup | Tabel `account`/`session`, `.env` / `/run/secrets/`, `/srv/backup/` | **Sangat Rahasia** | Kredensial & kunci autentikasi | Hash lambat (`scrypt` / `Argon2id`), cookie `HttpOnly` + `SameSite=Lax`, secrets di luar Git (`/run/secrets/` izin `600`), enkripsi backup `age` dengan *private key* terpisah di luar VM (`RR-03`, `RR-05`). |

---

## 2. Penerapan Prinsip Pemrosesan Data (UU 27/2022 Pasal 16 ayat 2 & PP 33/2026)

1. **Pengumpulan Terbatas & Sesuai Tujuan:** Aplikasi hanya meminta `name`, `email`, dan `password` saat pendaftaran (tanpa NIK/KTP atau data spesifik yang tidak relevan dengan audit keamanan).
2. **Keamanan Pemrosesan (Enkripsi, Pseudonimisasi, Pemulihan):**
   - Data in-transit dilindungi TLS 1.2/1.3 + HSTS melalui Caddy ([Caddyfile](../Caddyfile)).
   - Data dalam log keamanan dipseudonimisasi menggunakan `samarkanEmail()` di `lib/log-keamanan.ts`.
   - Basis data PostgreSQL diisolasi pada jaringan internal Docker (`backend`, `internal: true`) tanpa `ports` ke host.
   - Backup basis data dienkripsi asimetris dengan `age` dan diuji pemulihannya secara berkala ([backup-restore.md](./backup-restore.md)).
3. **Retensi & Penghapusan:** Salinan backup lama dirotasi otomatis setelah **14 hari** (`-mtime +14 -delete`), dan akun/target yang dihapus memicu penghapusan berantai (`onDelete: Cascade`) pada sesi serta target terkait.
