# Business Continuity Plan (BCP) — Tripleemat Security Assessor

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 4 — Pekan 13)
- **Rujukan Risiko:** [risk-register.md](./risk-register.md) (`RR-01` s.d. `RR-05`)

---

## 1. Layanan Kritis dan Target Pemulihan

| Komponen | Peran dalam Produk | RTO (Waktu Henti Maks.) | RPO (Kehilangan Data Maks.) |
| --- | --- | --- | --- |
| **PostgreSQL (`tripleemat-db`)** | Penyimpanan utama `Target`, `Temuan`, `User`, dan `Session` | **15 menit** | **24 jam** (backup harian 02.00 WIB) |
| **Next.js (`tripleemat-app`)** | Aplikasi web, API `/api/v1/*`, dan autentikasi | **10 menit** | 0 (stateless; state di DB) |
| **Caddy (`tripleemat-proxy`)** | Terminasi TLS 1.2/1.3, HSTS, dan *reverse proxy* | **5 menit** | 0 (konfigurasi di Git `Caddyfile`) |

---

## 2. Strategi Keberlangsungan & Pemulihan

1. **Infrastruktur Terdeklarasi:** Seluruh layanan dapat dibangun ulang dari repositori Git (`compose.yaml`, `Caddyfile`, `Dockerfile`) dan berkas secrets di luar Git (`/etc/tripleemat/secrets/`).
2. **Backup 3-2-1 Terenkripsi:** Backup harian terenkripsi asimetris (`age`) tersimpan lokal di `/srv/backup/` dan disalin *offsite* ke laptop administrator bersama *private key* (`backup-key.txt`). Prosedur lengkap ada pada [backup-restore.md](./backup-restore.md).
3. **Alur Komunikasi Insiden:**
   - Deteksi & penahanan awal oleh Operator/Admin menggunakan playbook di `security/playbooks/`.
   - Jika insiden berdampak pada kerahasiaan data pribadi pengguna (`User`), pemberitahuan kepada subjek data disiapkan maksimal **3 × 24 jam** sesuai UU PDP.

---

## 3. Pemeliharaan & Uji Berkala

- **Uji *Restore* Backup:** Minimal 1 kali setiap bulan ke container sementara.
- **Latihan *Tabletop*:** Minimal 1 kali per siklus rilis (`sec-0.3`) untuk memastikan playbook dan target RTO/RPO tetap realistis.
