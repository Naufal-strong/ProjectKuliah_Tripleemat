# Strategi Backup Terenkripsi dan Uji Pemulihan — Tripleemat Security Assessor

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 2 — Pekan 10)
- **Rujukan Risiko:** [risk-register.md](./risk-register.md) (`RR-01`, `RR-03`, `RR-04`)

---

## 1. Strategi 3-2-1, RPO, dan RTO

- **Target RPO (*Recovery Point Objective*):** Maksimal **24 jam** (jadwal backup otomatis harian setiap pukul **02.00 WIB** via cron).
- **Target RTO (*Recovery Time Objective*):** Maksimal **15 menit** (waktu dari penyiapan container PostgreSQL baru hingga data terverifikasi siap digunakan).
- **Pola 3-2-1:**
  1. **3 salinan data:** 1 database produksi (`tripleemat-db`), 1 backup terenkripsi lokal di VM (`/srv/backup/tripleemat-*.dump.age`), dan 1 salinan *offsite* di laptop administrator / penyimpanan terpisah.
  2. **2 media berbeda:** Volume Docker di VM dan penyimpanan laptop/eksternal (*offsite*).
  3. **1 salinan *offsite*:** Berkas `.dump.age` disalin secara terjadwal ke laptop (`scp`), bersama satu-satunya salinan *private key* (`backup-key.txt`).

---

## 2. Pengamanan Role Basis Data (*Least Privilege*)

Untuk membatasi dampak jika aplikasi web diretas (*SQL injection* atau RCE), akses PostgreSQL dipisah menjadi dua role:
1. **`app_owner`:** Pemilik skema, hanya dipakai saat `prisma migrate deploy` dan `pg_dump`.
2. **`app_runtime`:** Dipakai aplikasi Next.js saat berjalan (`CONNECT`, `USAGE`, `SELECT`, `INSERT`, `UPDATE`, `DELETE` pada tabel di skema `public`), **tanpa** hak `DROP TABLE`, `CREATE TABLE`, atau `SUPERUSER`.

```sql
-- Role pemilik skema (hanya untuk migrasi & backup)
CREATE ROLE app_owner LOGIN PASSWORD '...';

-- Role runtime aplikasi (least privilege)
CREATE ROLE app_runtime LOGIN PASSWORD '...';
GRANT CONNECT ON DATABASE produk TO app_runtime;
GRANT USAGE ON SCHEMA public TO app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_runtime;
```

---

## 3. Enkripsi Backup Asimetris (`age`)

- **Pembuatan kunci (dilakukan SEKALI SAJA di laptop, bukan di VM):**
  ```bash
  age-keygen -o backup-key.txt
  # Simpan public key (age1...) ke /etc/tripleemat/backup-recipients.txt di VM
  ```
- **Keunggulan:** VM hanya menyimpan *public key* (`backup-recipients.txt`). Jika VM diambil alih penyerang, penyerang hanya bisa membuat backup baru tetapi **tidak dapat mendekripsi** arsip backup lama (`RR-03`).
- **Skrip Otomatis:** [scripts/backup-tripleemat.sh](../scripts/backup-tripleemat.sh) (retensi 14 hari).

---

## 4. Prosedur dan Catatan Uji Pemulihan (*Restore Test*)

### Perintah Uji Pemulihan ke Container Sementara
```bash
# 1. Jalankan container PostgreSQL sementara (terpisah dari produksi)
docker run -d --name uji-restore -e POSTGRES_PASSWORD=uji postgres:17-alpine
docker exec uji-restore createdb -U postgres produk

# 2. Dekripsi dengan private key di laptop, lalu pulihkan
age -d -i backup-key.txt tripleemat-YYYYMMDD-HHMM.dump.age \
  | docker exec -i uji-restore pg_restore -U postgres -d produk --no-owner

# 3. Verifikasi jumlah baris tabel utama & bersihkan container uji
docker exec uji-restore psql -U postgres -d produk -c 'SELECT count(*) FROM "Target";'
docker exec uji-restore psql -U postgres -d produk -c 'SELECT count(*) FROM "Temuan";'
docker rm -f uji-restore
```

### Log Hasil Uji Pemulihan

| Parameter Uji | Hasil Pengamatan |
| --- | --- |
| **Tanggal Uji** | `[ISI: tanggal pelaksanaan restore test di VM/laptop]` |
| **Nama Berkas Backup** | `[ISI: mis. tripleemat-20261220-0200.dump.age]` |
| **Waktu Mulai – Selesai (Durasi)** | `[ISI: mis. 14:05:10 – 14:05:28 WIB (18 detik), bandingkan dengan target RTO 15 menit]` |
| **Jumlah Baris Produksi vs Hasil Restore** | `[ISI: mis. Target: X baris vs X baris; Temuan: Y baris vs Y baris]` |
| **Kendala & Perbaikan** | `[ISI: catat jika ada warning --no-owner atau kendala permission, lalu perbaikannya]` |
| **Jadwal Restore Test Berikutnya** | `[ISI: mis. 2027-01-20 (bulanan)]` |
