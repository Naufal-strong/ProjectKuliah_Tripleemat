# Playbook PB-01: Penyalahgunaan Kredensial & Probing IDOR (`DET-01` / `DET-02`)

- **Tanggal:** 2026-12-20
- **Versi Rilis:** `sec-0.3` (Checkpoint 4 — Pekan 13)
- **Rujukan Risiko:** [risk-register.md](../risk-register.md) (`RR-03`, `RR-05`)
- **Target Pemulihan:** **RTO 15 menit** | **RPO 24 jam**

---

## 1. Peran & Tanggung Jawab

| Peran | Tanggung Jawab Utama |
| --- | --- |
| **Incident Commander (IC)** | Mengoordinasikan respons, memutuskan eskalasi dan notifikasi UU PDP (3 × 24 jam bila ada kebocoran data pribadi). |
| **Security Analyst / Operator** | Memeriksa log terpusat di Grafana/Loki, memilah TP/FP, dan menjalankan penahanan. |
| **Database / Infra Admin** | Merotasi `BETTER_AUTH_SECRET`, mencabut sesi di tabel `session`, dan memulihkan layanan. |

---

## 2. Pemicu & *Decision Point*

- **Pemicu:** Alert `DET-01` (`login_gagal >= 5` dalam 5m) atau `DET-02` (`akses_ditolak >= 3` dalam 5m).
- **Decision Point 1 (Triage TP vs FP, ≤ 5 menit):**
  - *Jika* berasal dari salah ketik 1 pengguna dan berhenti → catat sebagai FP, tutup tiket.
  - *Jika* berpola otomatis / lintas target (`scan-2026-*`) atau diikuti login berhasil yang mencurigakan → nyatakan **Insiden Aktif** dan lanjut ke Penahanan.
- **Decision Point 2 (Kebocoran Data Pribadi / Temuan Audit, ≤ 15 menit):**
  - *Jika* terbukti ada akses tidak sah ke `Target`/`Temuan`/`User` → aktifkan prosedur notifikasi kegagalan perlindungan data pribadi maksimal **3 × 24 jam** (UU PDP Pasal 46 / PP 33/2026).

---

## 3. Langkah Penanganan

1. **Deteksi & Identifikasi:** Tarik log JSON terkait `userId`, `email` tersamar, `targetId`, dan `rute` dari Loki (`{container="tripleemat-app"}`).
2. **Penahanan (*Containment*):**
   - Cabut sesi akun terdampak dengan menghapus baris terkait pada tabel `session` PostgreSQL.
   - Jika `BETTER_AUTH_SECRET` dicurigai bocor, rotasi secret di `/etc/tripleemat/secrets/auth_secret` dan restart `tripleemat-app`.
   - Jika serangan berasal dari luar subnet sah, blokir IP sumber pada `ufw` atau *reverse proxy* Caddy.
3. **Pemberantasan (*Eradication*):**
   - Paksa reset kata sandi akun terdampak dan pastikan aturan `rateLimit` (`lib/auth.ts`) serta filter `pemilikId` (`app/api/v1/target/[id]/route.ts`) aktif.
4. **Pemulihan (*Recovery*):**
   - Jalankan `npx vitest run tests/api/target-idor.test.ts`, verifikasi login normal dan akses `https://tripleemat.test` kembali sehat.
5. **Pascainsiden:** Dokumentasikan kronologi, waktu respons vs RTO/RPO, dan pembaruan aturan di `alerts-analysis.md`.
