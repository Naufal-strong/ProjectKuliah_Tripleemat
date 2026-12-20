# Laporan Simulasi Insiden (*Tabletop Exercise*) & Evaluasi Pascainsiden

- **Tanggal Pelaksanaan:** `[ISI: tanggal pelaksanaan simulasi / tabletop]`
- **Versi Rilis:** `sec-0.3` (Checkpoint 4 — Pekan 13)
- **Playbook yang Diuji:** [PB-01](./playbooks/pb-01-kredensial-dan-idor.md) dan [PB-02](./playbooks/pb-02-pemulihan-layanan-dan-db.md)
- **Target BCP:** **RTO 15 menit** | **RPO 24 jam** ([bcp.md](./bcp.md))

---

## 1. Skenario Simulasi Insiden

**Skenario:** Penyerang melakukan *brute force* login (`DET-01`) menggunakan daftar kredensial dari kebocoran layanan lain, berhasil masuk ke satu akun `PENGGUNA` sintetis, lalu mencoba memodifikasi/mengakses `Target` milik pengguna lain (`DET-02` IDOR). Selama respons, tim juga menguji kesiapan pemulihan basis data dari backup terenkripsi (`PB-02`).

---

## 2. Kronologi Simulasi (Deteksi hingga Pemulihan)

| Tahap | Waktu (WIB) | Aktivitas & Bukti | Peran Bertugas |
| --- | --- | --- | --- |
| **Deteksi** | `[ISI: T+00m]` | Simulasi `simulasi-det01-bruteforce.sh` & `simulasi-det02-idor.sh` memicu alert `DET-01` dan `DET-02` di Grafana/Loki. | Security Analyst |
| **Triage (*Decision Point 1*)** | `[ISI: T+03m]` | Verifikasi log JSON `login_gagal` dan `akses_ditolak`; diklasifikasikan sebagai **True Positive** (bukan salah ketik biasa). | Incident Commander |
| **Penahanan (*Containment*)** | `[ISI: T+06m]` | Sesi akun terdampak dicabut dari tabel `session`, IP penyerang diblokir, dan verifikasi `rateLimit` aktif (`429`). | Database / Infra Admin |
| **Pemberantasan & Pemulihan** | `[ISI: T+12m]` | Rotasi secret/kata sandi uji, jalankan `npx vitest run tests/api/target-idor.test.ts` (lulus), dan uji kesiapan *restore* DB dari `.dump.age`. | Infra Admin & App Owner |
| **Verifikasi Selesai** | `[ISI: T+14m]` | Layanan `https://tripleemat.test` kembali normal, seluruh data `Target` & `Temuan` terverifikasi utuh. | Incident Commander |

---

## 3. Penilaian Ketercapaian RTO dan RPO

| Metrik | Target BCP | Hasil Simulasi | Status |
| --- | --- | --- | --- |
| **RTO (*Recovery Time Objective*)** | ≤ 15 menit | `[ISI: durasi total aktual dari deteksi/gangguan hingga layanan pulih]` | `[ISI: Tercapai / Tidak Tercapai]` |
| **RPO (*Recovery Point Objective*)** | ≤ 24 jam | `[ISI: usia backup terakhir saat simulasi, mis. < 24 jam]` | `[ISI: Tercapai / Tidak Tercapai]` |

---

## 4. Evaluasi Pascainsiden & Perbaikan Konkret

1. **Perbaikan Konkret 1 (*Tuning* Deteksi):** Menyelaraskan ambang alert `DET-01` (`>= 5` dalam 5 menit) dengan `rateLimit` aplikasi agar *brute force* terdeteksi tanpa menimbulkan *false positive* dari salah ketik normal.
2. **Perbaikan Konkret 2 (Otomatisasi Penahanan):** Menyiapkan perintah cepat pencabutan sesi di tabel `session` agar fase *containment* berjalan di bawah 5 menit.
3. **Perbaikan Konkret 3 (Kesiapan *Offsite*):** Memastikan `backup-key.txt` dan salinan `.dump.age` terbaru terverifikasi di laptop administrator sebelum rilis `sec-0.3`.
