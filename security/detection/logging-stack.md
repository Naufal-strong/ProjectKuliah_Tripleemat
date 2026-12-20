# Arsitektur Log Terpusat dan Sinkronisasi Waktu — Tripleemat Security Assessor

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 3 — Pekan 11–12)
- **Rujukan Risiko:** [risk-register.md](../risk-register.md) (`RR-02`, `RR-03`, `RR-05`)

---

## 1. Sinkronisasi Waktu (*Time Synchronization*)

Agar korelasi antara log aplikasi (`waktu` ISO-8601 UTC dari `lib/log-keamanan.ts`) dan log sistem (`auth.log`, `ufw.log`) akurat, host VM wajib menggunakan NTP aktif:

```bash
timedatectl status
# Pastikan:
# System clock synchronized: yes
# NTP service: active
```

---

## 2. Alur Pengumpulan Log (`Grafana Alloy → Loki → Grafana`)

1. **Sumber Log Aplikasi:** Container `tripleemat-app` menghasilkan log JSON terstruktur ke `stdout` melalui `catatKejadian()` (`lib/log-keamanan.ts`) dengan format:
   `{"waktu":"...","jenis":"akses_ditolak|login_gagal",...}`
   (tanpa kata sandi, token, cookie, atau email mentah).
2. **Sumber Log Sistem & Proxy:** Container `tripleemat-proxy` (Caddy) serta log host `/var/log/auth.log` dan `/var/log/ufw.log`.
3. **Kolektor & Penyimpanan:** Grafana Alloy (`alloy-config.alloy`) membaca log container Docker dan file `/var/log/*.log`, lalu mendorongnya ke **Loki** untuk di-query oleh **Grafana Alerting**.

---

## 3. Menjalankan Stack Logging di VM

```bash
docker compose -f compose.yaml -f security/detection/docker-compose.logging.yml up -d
```

- Grafana UI hanya diikat ke `127.0.0.1:3001` (diakses via SSH tunnel `ssh -L 3001:127.0.0.1:3001 user@192.168.56.10` agar panel monitoring tidak terekspos ke publik).
