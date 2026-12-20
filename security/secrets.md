# Manajemen Secrets dan Pemindaian Riwayat Git — Tripleemat Security Assessor

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 2 — Pekan 10)
- **Rujukan Risiko:** [risk-register.md](./risk-register.md) (`RR-03`, `RR-05`)

---

## 1. Inventaris Secrets (Tanpa Nilai Asli)

| Nama Secret | Kegunaan | Lokasi Penyimpanan Aman (Produksi / VM) | Tidak Boleh Berada Di |
| --- | --- | --- | --- |
| `POSTGRES_PASSWORD` | Kata sandi role basis data PostgreSQL | `/etc/tripleemat/secrets/db_password` (izin `600`), di-mount ke `/run/secrets/db_password` | Git, `compose.yaml` literal, `Dockerfile`, log |
| `DATABASE_URL` | Koneksi Prisma (`app_runtime`) ke PostgreSQL | `/etc/tripleemat/secrets/database_url` (izin `600`) atau `.env` lokal di luar Git | Git, `NEXT_PUBLIC_*`, pesan galat klien |
| `BETTER_AUTH_SECRET` | Kunci penandatanganan & verifikasi sesi Better Auth (min. 32 byte acak) | `/etc/tripleemat/secrets/auth_secret` (izin `600`) atau `.env` lokal di luar Git | Git, kode sumber, *image layer* |
| `CUACA_API_KEY` | Kunci API layanan cuaca eksternal (opsional) | `.env.local` lokal di luar Git (kosong di `.env.example`) | Git, Client Component |
| `backup-key.txt` (*Private Key* `age`) | Dekripsi berkas backup `.dump.age` saat *restore* | **Hanya di laptop administrator** (di luar VM & di luar Git) | VM produksi, Git, folder proyek |

---

## 2. Penyimpanan Secrets di Luar Kode & Repositori

1. **Template Aman:** Repositori hanya melacak [.env.example](../.env.example) yang berisi nama variabel kosong. Seluruh berkas `.env`, `.env.local`, `.env.test`, dan `.lab/` diabaikan oleh `.gitignore`.
2. **Docker Compose Secrets (VM Produksi):** Di VM, berkas secret disimpan pada `/etc/tripleemat/secrets/` dengan hak akses `chmod 600` (hanya pemilik yang bisa membaca) dan diteruskan ke container melalui `/run/secrets/<nama>` sehingga tidak pernah tertulis di riwayat Git maupun *layer* image Docker.
3. **Pembuatan Secret Acak Baru:**
   ```bash
   openssl rand -base64 32
   ```

---

## 3. Hasil Pemindaian Riwayat Git (`gitleaks`)

- **Berkas Laporan:** [gitleaks.json](./gitleaks.json)
- **Perintah Pemindaian:**
  ```bash
  gitleaks git -v --report-path security/gitleaks.json
  ```
- **Hasil Pemindaian:** **0 kebocoran (*no leaks found*)** dari **24 commit** (~2,25 MB data) yang dipindai oleh `zricethezav/gitleaks:latest` pada `2026-12-20`.
- **Pemeriksaan Lanjutan:** `git log --all --oneline -- .env .env.local` bernilai kosong (tidak ada `.env` atau `.env.local` dalam riwayat Git), dan hanya `.env.example` yang terlacak Git.

---

## 4. Prosedur Rotasi dan Respons Kebocoran Secret

### Jadwal Rotasi Berkala
- `BETTER_AUTH_SECRET` dan `POSTGRES_PASSWORD`: dirotasi setiap pergantian milestone rilis (atau minimal setiap 90 hari) dengan menghasilkan nilai acak baru via `openssl rand -base64 32`, memperbarui berkas di `/etc/tripleemat/secrets/`, lalu memulai ulang container (`docker compose up -d`).

### Langkah Darurat Jika Secret Terdeteksi Bocor di Git
1. **Revoke & Rotate Lebih Dulu:** Anggap secret yang pernah masuk commit sudah diketahui pihak luar. Segera ganti `POSTGRES_PASSWORD` di PostgreSQL dan buat `BETTER_AUTH_SECRET` baru di server.
2. **Bersihkan Riwayat Git:** Jalankan `git-filter-repo --sensitive-data-removal` pada berkas yang bocor, lalu lakukan `git push --force`.
3. **Aktifkan Proteksi Tambahan:** Aktifkan *Secret Scanning* dan *Push Protection* di pengaturan keamanan GitHub agar *push* yang mengandung secret ditolak sebelum masuk repositori.
