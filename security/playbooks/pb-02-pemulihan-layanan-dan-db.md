# Playbook PB-02: Gangguan Layanan, Kerusakan Data, & Pemulihan Basis Data

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 4 — Pekan 13)
- **Rujukan Risiko:** [risk-register.md](../risk-register.md) (`RR-01`, `RR-03`, `RR-04`)
- **Target Pemulihan:** **RTO 15 menit** | **RPO 24 jam**

---

## 1. Peran & Tanggung Jawab

| Peran | Tanggung Jawab Utama |
| --- | --- |
| **Incident Commander (IC)** | Menetapkan status *downtime*, menyetujui pemulihan dari backup, dan mengonfirmasi kelayakan sebelum layanan dibuka kembali. |
| **Infra / Database Admin** | Mengisolasi container terdampak, mendekripsi arsip `.dump.age` memakai `backup-key.txt` dari penyimpanan *offsite*, dan menjalankan `pg_restore`. |
| **Application Owner** | Memverifikasi integritas data `Target` & `Temuan` serta fungsi aplikasi pascapemulihan. |

---

## 2. Pemicu & *Decision Point*

- **Pemicu:** Container `tripleemat-app` atau `tripleemat-db` tidak sehat/*down*, korupsi data, atau terindikasi penyusupan/modifikasi tidak sah pada sistem.
- **Decision Point 1 (Restart vs Rebuild & Restore, ≤ 5 menit):**
  - *Jika* gangguan murni proses aplikasi tanpa korupsi data → restart container (`docker compose up -d`) dan periksa log.
  - *Jika* ada indikasi korupsi data, kehilangan data, atau kompromi host/container → isolasi layanan (`docker compose stop app proxy`) dan lanjut ke **Pemulihan dari Backup Terenkripsi**.
- **Decision Point 2 (Validasi Integritas Data):**
  - Pastikan jumlah baris `"Target"` dan `"Temuan"` sesuai catatan terakhir sebelum mengarahkan trafik kembali ke `proxy`.

---

## 3. Langkah Penahanan & Pemulihan

1. **Penahanan (*Containment*):** Hentikan `proxy` dan `app` agar tidak ada penulisan data baru atau kebocoran lanjutan (`docker compose stop proxy app`).
2. **Penyiapan & Pemulihan (*Recovery*):**
   - Ambil berkas backup terenkripsi terbaru (`.dump.age`) dan `backup-key.txt` dari lokasi *offsite* (laptop administrator).
   - Dekripsi dan pulihkan ke container `db` bersih mengikuti prosedur di [backup-restore.md](../backup-restore.md):
     ```bash
     age -d -i backup-key.txt tripleemat-YYYYMMDD-HHMM.dump.age \
       | docker compose exec -T db pg_restore -U app_owner -d produk --clean --if-exists --no-owner
     ```
   - Jalankan `docker compose up -d` untuk menyalakan kembali `app` dan `proxy`.
3. **Verifikasi:** Periksa jumlah baris tabel `"Target"` & `"Temuan"`, uji akses `https://tripleemat.test`, dan pastikan header keamanan/TLS tetap aktif.
4. **Pascainsiden:** Catat durasi total pemulihan terhadap **RTO 15 menit** dan kehilangan data terhadap **RPO 24 jam** di [tabletop-report.md](../tabletop-report.md).
