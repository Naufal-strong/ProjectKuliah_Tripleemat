# Aturan Firewall, Segmentasi Jaringan, dan TLS — Tripleemat Security Assessor

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 1 — Pekan 9)
- **Rujukan Risiko:** [risk-register.md](./risk-register.md) (`RR-01` s.d. `RR-05`)

---

## 1. Kebijakan Firewall Host (`ufw` — Default Deny)

Seluruh lalu lintas masuk (*incoming*) ditolak secara bawaan (`default deny incoming`), sedangkan lalu lintas keluar diizinkan (`default allow outgoing`). Hanya port pada tabel *allow list* berikut yang dibuka:

| Layanan | Port / Protokol | Sumber yang Diizinkan | Aksi | Alasan & ID Risiko |
| --- | --- | --- | --- | --- |
| **HTTPS (Reverse Proxy Caddy)** | `443/tcp` | Semua (pengguna / klien lab) | `ALLOW` (via Docker `proxy`) | Jalur utama aplikasi terenkripsi TLS 1.2/1.3 + HSTS (`RR-03`, `RR-05`). |
| **HTTP (Redirect ke HTTPS)** | `80/tcp` | Semua | `ALLOW` (via Docker `proxy`) | Hanya mengalihkan permintaan HTTP ke HTTPS (`308`/`301`) agar tidak terjadi *TLS stripping* (`RR-05`). |
| **SSH Administrasi VM** | `22/tcp` | Subnet host-only VM saja (mis. `192.168.56.0/24`) | `ALLOW IN` | Administrasi server terbatas dari jaringan host-only; login hanya via SSH key (`RR-05`). |
| **Aplikasi Next.js** | `3000/tcp` | **Tidak ada dari luar** (hanya dari `proxy` di jaringan `frontend`) | `DENY` (tidak diterbitkan) | Mencegah bypass *reverse proxy*, TLS, dan header keamanan (`RR-02`, `RR-04`, `RR-05`). |
| **Basis Data PostgreSQL** | `5432/tcp` | **Tidak ada dari luar** (hanya dari `app` di jaringan `backend`) | `DENY` (tidak diterbitkan) | Melindungi data temuan audit & kredensial dari akses jaringan langsung (`RR-03`). |
| **Lainnya** | `*` | Semua | `DENY` (*default deny*) | Prinsip *fail-safe defaults* untuk memperkecil *attack surface* (`RR-02`, `RR-04`). |

---

## 2. Segmentasi Jaringan Container (`compose.yaml`)

Arsitektur jaringan dipecah menjadi dua zona pada `compose.yaml`:

1. **`frontend` (`tripleemat_frontend`):** Menghubungkan container `proxy` (Caddy) dan `app` (Next.js). Hanya `proxy` yang menerbitkan port `80` dan `443` ke host.
2. **`backend` (`tripleemat_backend`, `internal: true`):** Menghubungkan container `app` dan `db` (PostgreSQL). Karena `internal: true`, container `db` tidak memiliki akses keluar ke internet dan tidak dapat dijangkau dari `proxy` maupun dari luar VM.

---

## 3. Konfigurasi TLS (`Caddyfile`)

- Domain uji lokal: `tripleemat.test` (RFC 6761 `.test` TLD).
- `tls internal`: Caddy menerbitkan sertifikat dari Root CA internalnya dengan protokol bawaan **TLS 1.2 dan TLS 1.3** (TLS 1.0/1.1 nonaktif).
- `header Strict-Transport-Security "max-age=63072000"`: mengaktifkan HSTS (2 tahun).
- `reverse_proxy app:3000`: meneruskan trafik terdekripsi ke layanan `app` di jaringan internal `frontend`.

---

## 4. Perintah Verifikasi & Pengumpulan Bukti (Checkpoint 1)

> Jalankan pemindaian **dari laptop (host)** ke **IP host-only VM** (ganti `192.168.56.10` dengan IP VM Anda). Jangan jalankan `nmap` ke `localhost` di dalam VM karena tidak menguji firewall.

### A. Bukti Sebelum Firewall (`security/scan-before.txt`)
```bash
# Dari laptop (sebelum ufw enable & sebelum segmentasi/Caddy aktif)
nmap -sT -p- 192.168.56.10 | tee security/scan-before.txt
```

### B. Konfigurasi `ufw` di Dalam VM
```bash
# 1. Izinkan SSH hanya dari subnet host-only laptop->VM LEBIH DULU
sudo ufw allow from 192.168.56.0/24 to any port 22 proto tcp

# 2. Kebijakan bawaan
sudo ufw default deny incoming
sudo ufw default allow outgoing

# 3. Aktifkan dan periksa aturan
sudo ufw enable
sudo ufw status verbose
```

### C. Jalankan Stack Docker Baru di VM
```bash
docker compose up -d --build
```

### D. Bukti Sesudah Firewall & Segmentasi (`security/scan-after.txt`)
```bash
# Dari laptop ke IP VM: hanya 22, 80, 443 yang open
nmap -sT -p- 192.168.56.10 | tee security/scan-after.txt

# Uji negatif: port 3000 dan 5432 harus timed out / filtered
nc -zv -w 3 192.168.56.10 5432 2>&1 | tee -a security/scan-after.txt
nc -zv -w 3 192.168.56.10 3000 2>&1 | tee -a security/scan-after.txt
```

### E. Verifikasi TLS & HSTS (`security/tls-check.txt`)
1. Tambahkan pemetaan domain di `/etc/hosts` (atau `C:\Windows\System32\drivers\etc\hosts` di Windows):
   `192.168.56.10 tripleemat.test`
2. Salin Root CA Caddy dari VM (untuk verifikasi `curl --cacert`):
   `docker compose cp proxy:/data/caddy/pki/authorities/local/root.crt ./root.crt`
3. Jalankan uji TLS & simpan ke `security/tls-check.txt`:
   ```bash
   {
     echo "=== Uji TLS 1.3 (Harus Berhasil) ==="
     openssl s_client -connect tripleemat.test:443 -tls1_3 </dev/null 2>&1 | grep -E "Protocol|Cipher|Verify"
     echo "=== Uji Negatif TLS 1.1 (Harus Gagal) ==="
     openssl s_client -connect tripleemat.test:443 -tls1_1 </dev/null 2>&1 | tail -n 5
     echo "=== Uji Header HSTS & Redirect HTTP->HTTPS ==="
     curl -sI --cacert root.crt https://tripleemat.test | grep -i strict
     curl -sI http://tripleemat.test | grep -i location
   } | tee security/tls-check.txt
   ```
