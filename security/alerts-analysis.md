# Analisis Peringatan Keamanan (*Alerts Analysis*) — Tripleemat Security Assessor

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 3 — Pekan 11–12)
- **Rujukan Risiko:** [risk-register.md](./risk-register.md) (`RR-02`, `RR-03`, `RR-05`)

---

## 1. Ringkasan Eksekusi Simulasi & Pemilahan Peringatan

Ketiga aturan deteksi pada [rules.yaml](./detection/rules.yaml) diuji terhadap produk sendiri menggunakan akun sintetis `@contoh.test` dan log terpusat (`Grafana Alloy → Loki → Grafana`).

| ID Aturan | Skenario Uji | Klasifikasi | Bukti Log & Waktu Tersinkron | Analisis & Tindakan Tuning |
| --- | --- | --- | --- | --- |
| **DET-01** (`login_gagal >= 5 / 5m`) | Simulasi `simulasi-det01-bruteforce.sh` (6x gagal login `budi@contoh.test`) | **True Positive (TP)** | `[ISI: tempel potongan log JSON login_gagal & screenshot/status alert DET-01 Firing dari Grafana]` | Pola 6 percobaan gagal berturut-turut dalam <1 menit disertai HTTP `429` membuktikan serangan *brute force* nyata. |
| **DET-01** (Aktivitas normal) | Pengguna salah ketik kata sandi 1–2 kali lalu berhasil masuk | **False Positive (FP) — Dicegah** | Tidak memicu alert karena ambang batas disetel `>= 5` dalam 5 menit | Awalnya bila ambang `>= 2` berpotensi FP tinggi; *tuning* ke `>= 5` sejalan dengan `rateLimit` `max: 5` pada `lib/auth.ts`. |
| **DET-02** (`akses_ditolak >= 3 / 5m`) | Simulasi `simulasi-det02-idor.sh` (4x `PATCH` Budi ke target Ani `scan-2026-001`) | **True Positive (TP)** | `[ISI: tempel baris log JSON {"jenis":"akses_ditolak","userId":...,"targetId":"scan-2026-001"} & status alert DET-02]` | Empat kali `404` beruntun pada rute mutasi `PATCH /api/v1/target/[id]` oleh `userId` yang sama menunjukkan *probing* IDOR aktif. |
| **DET-02** (Salah klik/tautan lama) | 1x membuka ID target yang sudah dihapus | **False Positive (FP) — Dicegah** | Tidak memicu alert karena ambang batas `>= 3` dalam 5 menit | Jika pengguna hanya 1x mengakses target yang baru dihapus, tidak dianggap serangan IDOR. |
| **DET-03** (`[UFW BLOCK]` / SSH fail `>= 5 / 5m`) | Simulasi `simulasi-det03-ufw-probe.sh` (koneksi ke port `5432, 3000, 8080, 23, 3306`) | **True Positive (TP)** | `[ISI: tempel baris log [UFW BLOCK] dari /var/log/ufw.log & status alert DET-03]` | Pemindaian beruntun ke beberapa port tertutup dalam hitungan detik mengindikasikan fase *Reconnaissance* (`T1046`). |
| **DET-03** (Noise jaringan lokal) | Broadcast mDNS/UPnP Windows ke IP VM yang diblokir `ufw` | **False Positive (FP)** | `[ISI: catat bila ada log UFW BLOCK port UDP 5353/1900 atau IP loopback]` | **Tuning:** filter aturan DET-03 hanya pada protokol `PROTO=TCP` ke port layanan (`22, 80, 443, 3000, 5432`) atau kecualikan multicast `224.0.0.0/4`. |

---

## 2. Verifikasi Sinkronisasi Waktu & Privasi Log

- **Sinkronisasi Waktu (`timedatectl status`):** `[ISI: tempel keluaran timedatectl status dari VM yang menunjukkan NTP service: active]`
- **Privasi Log:** Seluruh baris log aplikasi pada Loki diverifikasi tidak memuat kata sandi, cookie sesi, maupun alamat email mentah (email tersamar oleh `samarkanEmail()`).
