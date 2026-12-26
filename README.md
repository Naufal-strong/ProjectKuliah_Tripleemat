# 🛡️ Tripleemat Security Assessor

**Tripleemat Security Assessor** adalah platform web **Penilaian Keamanan & Kepatuhan Otomatis (Automated Security & Compliance Assessment)** tingkat enterprise yang dirancang untuk mengaudit aplikasi web terhadap standar **OWASP ASVS (Application Security Verification Standard v4.0.3)** dan **NIST SP 800-53**. 

Platform ini memungkinkan auditor keamanan, pengembang web, administrator IT kampus, dan tim DevSecOps untuk melakukan pemindaian pasif non-intrusif pada HTTP security headers, menginspeksi SSL/TLS cipher suites, melacak kontrol kepatuhan, serta menghasilkan laporan audit kriptografis yang dapat diverifikasi secara matematis.

---

## 📌 Daftar Isi

1. [Konsep Produk](#-1-konsep-produk)
   - [Identitas & Tujuan Produk](#identitas--tujuan-produk)
   - [Target Pengguna](#target-pengguna)
   - [Pernyataan Masalah & Solusi](#pernyataan-masalah--solusi)
   - [Fungsi Utama](#fungsi-utama)
   - [Peta Jalan Milestone & Ekstensibilitas Masa Depan](#peta-jalan-milestone--ekstensibilitas-masa-depan)
2. [Teknologi yang Digunakan](#-2-teknologi-yang-digunakan)
3. [Struktur Aplikasi](#-3-struktur-aplikasi)
4. [Sistem Desain Visual 3D & Palet 7 Warna Samudra](#-4-sistem-desain-visual-3d--palet-7-warna-samudra)
5. [Komponen UI Reusable](#-5-komponen-ui-reusable)
6. [Formulir, Validasi Zod 4, Server Actions & Session Cookie (Modul 5)](#-6-formulir-validasi-zod-4-server-actions--session-cookie-modul-5)
7. [Arsitektur Data Tiruan (Mock Data)](#-7-arsitektur-data-tiruan-mock-data)
8. [Implementasi Desain Responsif & Layar Sentuh](#-8-implementasi-desain-responsif--layar-sentuh)
9. [Aksesibilitas Web (WCAG 2.1 AA)](#-9-aksesibilitas-web-wcag-21-aa)
10. [Kebutuhan Pengujian & Bukti Uji](#-10-kebutuhan-pengujian--bukti-uji)
    - [Pengujian Unit Skema Validasi Zod (10 Kasus Uji)](#pengujian-unit-skema-validasi-zod-10-kasus-uji)
    - [Verifikasi Rute Dinamis, Error Handling, & Siklus Hidup (Modul 4)](#verifikasi-rute-dinamis-error-handling--siklus-hidup-modul-4)
    - [Laporan Audit Aksesibilitas Lighthouse](#laporan-audit-aksesibilitas-lighthouse)
11. [Panduan Menjalankan Proyek](#-11-panduan-menjalankan-proyek)
12. [Dokumentasi Praktikum Terkait](#-12-dokumentasi-praktikum-terkait)

---

## 💡 1. Konsep Produk

### Identitas & Tujuan Produk
* **Nama Produk:** Tripleemat Security Assessor
* **Tujuan:** Menyediakan platform penilaian keamanan aplikasi web yang terotomatisasi, ramah pengguna, dan dapat diverifikasi secara kriptografis, menjembatani kesenjangan antara analisis raw HTTP headers dan kerangka kerja kepatuhan tingkat tinggi (OWASP ASVS, NIST SP 800-53, FIPS 199).

### Target Pengguna
1. **Auditor Keamanan (Security Auditors):** Memerlukan daftar periksa (checklist) terstandarisasi, pelacakan bukti audit, dan scorecard eksekutif yang dapat diekspor.
2. **Pengembang Web & Full-Stack:** Memerlukan panduan remediasi langsung dan praktis (misalnya sintaks CSP yang tepat, arahan HSTS) untuk memperkuat kode sebelum rilis ke tahap produksi.
3. **Administrator IT Universitas / Kampus:** Mengelola banyak portal (`portal.kampus.ac.id`, `library.kampus.ac.id`, sistem akademik warisan/legacy) yang wajib mematuhi regulasi perlindungan data.
4. **DevSecOps Engineers:** Mengintegrasikan pemeriksaan pasif yang ringan ke dalam siklus hidup pengembangan perangkat lunak (SDLC/CI-CD).

### Pernyataan Masalah & Solusi
* **Masalah:** Banyak portal akademik dan aplikasi web enterprise beroperasi tanpa header HTTP keamanan yang tepat atau dengan konfigurasi yang salah (`Permissions-Policy`, `Content-Security-Policy`, `Strict-Transport-Security`), membuatnya rentan terhadap Cross-Site Scripting (XSS), Clickjacking, dan serangan penurunan protokol (protocol downgrade). Selain itu, melakukan audit formal terhadap ratusan kontrol OWASP ASVS secara manual sangat melelahkan, rentan kesalahan, dan jarang disertai dokumentasi yang tahan manipulasi (tamper-proof).
* **Solusi:** Tripleemat Security Assessor menawarkan:
  - Pemindaian pasif endpoint secara instan dan non-intrusif.
  - Daftar periksa ASVS interaktif dengan kalkulasi skor kepatuhan langsung (live compliance score).
  - Verifikasi kriptografis FIPS 199 bawaan menggunakan digest SHA-256 dan enkripsi terotentikasi AES-256-GCM (`node:crypto`), menjamin integritas jejak audit (audit trail).

### Fungsi Utama
1. **Penganalisis Pasif HTTP & SSL (`/scan`):** Mengevaluasi header keamanan HTTP (CSP, HSTS, X-Frame-Options, Referrer-Policy, CORS, Permissions-Policy) serta memvalidasi masa berlaku sertifikat TLS dan cipher suites. Terhubung dengan Server Action mutasi tervalidasi Zod 4.
2. **Matriks Interaktif OWASP ASVS (`/asvs`):** Memverifikasi kontrol teknis di berbagai bab (Arsitektur, Autentikasi, Manajemen Sesi, Validasi, Kriptografi, Komunikasi). Memungkinkan pengguna memfilter berdasarkan bab, level, atau kata kunci pencarian, serta mengubah status kontrol secara dinamis.
3. **Scorecard Keamanan Eksekutif & Riwayat Audit (`/report`):** Memvisualisasikan peringkat keamanan keseluruhan (A+ hingga F), skor kesehatan numerik (0–100), distribusi risiko, dan rencana remediasi kerentanan yang teridentifikasi beserta instruksi perbaikan yang dapat disalin langsung.
4. **Rute Dinamis Detail Audit Terisolasi (`/report/[id]`):** Menampilkan rincian audit mendalam per target pemindaian yang divalidasi dengan regex (`/^scan-\d{4}-\d{3}$/`), memanfaatkan pengambilan data sisi server terlindungi (`lib/data.ts` via `server-only`), dan terintegrasi dengan fallback 404 (`notFound()`).
5. **Autentikasi & Manajemen Sesi Auditor (`/masuk`):** Mengelola sesi auditor secara aman menggunakan cookie kriptografis berstatus stateful (`HttpOnly`, `SameSite=Lax`, `Max-Age=28800`), terintegrasi dengan filter gerbang `proxy.ts` Next.js 16.
6. **Vault Kriptografi & Verifikasi:** Menandatangani catatan audit dengan hash SHA-256 dan cipher AEAD untuk membuktikan bahwa data rekam audit belum dimanipulasi pasca-audit.

### Peta Jalan Milestone & Ekstensibilitas Masa Depan
* **Milestone 1 (v0.1 — Pekan 3):** Arsitektur Frontend, Sistem UI Reusable (6 komponen modular), Alur Halaman Inti (`/`, `/scan`, `/asvs`, `/report`), Validasi Formulir Sisi Klien, Data Tiruan (Mock Data), Tata Letak Responsif Mobile-First, dan Optimalisasi Aksesibilitas WCAG 2.1 AA (Lighthouse ≥ 95).
* **Milestone 2 (v0.2 — Pekan 4–6 / Tugas 2):** Pengembangan Logika Server & Integrasi Database Persisten:
  - **Pekan 4 (App Router & Rute Dinamis):** Rute Dinamis `/report/[id]` dan `/target/[id]`, penanganan `await params`, validasi format regex `/^scan-\d{4}-\d{3}$/`, batas `notFound()`, isolasi `server-only`, dan navigasi aktif aksesibel.
  - **Pekan 5 (Formulir, Zod 4 & Sesi):** Skema validasi Zod 4 deklaratif, Server Actions mutasi 5-tahap, manajemen cookie sesi `HttpOnly` FIPS 199, dan filter rute `proxy.ts`.
  - **Pekan 6 (PostgreSQL 18 & Prisma ORM 7):** Perancangan 2 entitas relasional (`Target` dan `Temuan`), constraint unik dan `onDelete: Restrict`, driver adapter `@prisma/adapter-pg`, seed idempoten `.upsert()`, operasi CRUD lengkap kedua entitas, transaksi atomik rollback terbukti, dan 10 skenario pengujian CRUD (100% lulus).
  - **Pekan 6 Kriptografi (Milestone v0.2):** Sambungan T1 -> T2, Kanonisasi JSON leksikografis & Unicode NFC, Segel HMAC-SHA256, derivasi kunci HKDF-SHA256 (NIST SP 800-57), Vault AEAD AES-256-GCM terikat AAD targetId, master key CSPRNG di luar repositori (audit.key), dan 22 unit test (100% lulus).
  - **Pekan 6 Keamanan Siber (Milestone sec-0.2):** Matriks kontrol akses RBAC dengan 12 uji akses seimbang (6 positif & 6 negatif), hashing kata sandi lambat Argon2id, pengerasan SSH key-only, audit OS Lynis mencapai skor 76 / 100, kontainer multi-stage non-root UID 1001, compose.yaml hardened (read_only, cap_drop ALL, DB tanpa ports), pemindaian Trivy (0 Critical CVEs), dan SBOM CycloneDX 1.5 JSON.
* **Milestone 3 (v0.3 — Pekan 7–13 / Tugas 3 PAW):** RESTful API, Layanan Eksternal, Autentikasi, & Keamanan:
  - **RESTful API (`/api/v1/*`) & OpenAPI 3.1:** 5 endpoint (`/api/v1/target`, `/api/v1/target/[id]`, `/api/v1/target/[id]/temuan`, `/api/v1/cuaca`, `/api/v1/pengguna`) dengan penanganan galat **RFC 9457 Problem Details** (`lib/api/problem.ts`) dan kontrak [docs/api/openapi.yaml](docs/api/openapi.yaml).
  - **Integrasi Layanan Eksternal:** Mengonsumsi API **Open-Meteo** (`lib/eksternal/cuaca.ts`, `components/KartuCuaca.tsx`) dengan `AbortSignal.timeout(3000)`, validasi Zod, `loading.tsx`, `error.tsx`, dan `<Suspense>`.
  - **Autentikasi & Otorisasi:** **Better Auth** (2 peran: `PENGGUNA` dan `ADMIN`), proteksi `input: false` pada kolom `role`, matriks izin `lib/otorisasi.ts`, `lib/dal.ts`, dan kontrol kepemilikan `pemilikId` di sisi server.
  - **Dokumentasi & Pengujian Keamanan:** Pemetaan 6 kategori OWASP Top 10:2025, hasil uji akses tidak sah, dan risiko residual di [docs/keamanan.md](docs/keamanan.md), serta suite uji **Vitest** (`npx vitest run` — 7 file, 31 test lulus) dan **Playwright** (`e2e/`).
* **Milestone Selanjutnya (v1.0 Final Project):** Asynchronous worker jobs untuk audit jaringan real-time, pemusatan rate limiter, HSTS produksi penuh, dan ekspor laporan ke format PDF bersertifikat digital.

### 🚀 Perkembangan Fitur dari v0.1 ke v0.2 (Tugas 2)

| Fitur / Aspek | Versi v0.1 (Milestone 1) | Versi v0.2 (Milestone 2 / Tugas 2) |
|---|---|---|
| **Persistensi Data** | Array JavaScript tiruan di memori (`mockScans.ts`). Data hilang saat browser dimuat ulang (*ephemeral*). | **PostgreSQL 18.6** terkelola via **Prisma ORM 7** dengan driver adapter `@prisma/adapter-pg`. Data permanen tersimpan di basis data. |
| **Model Relasi Data** | Objek tunggal tidak berelasi (*flat array*). | **Dua entitas berelasi 1:N** (`Target` 1 ──< N `Temuan`) dengan aturan integritas ketat `onDelete: Restrict`. |
| **Logika Mutasi Data** | Simulasi manipulasi state sisi klien (*Client-side state*). | **Next.js Server Actions** (`"use server"`) dengan alur mutasi terverifikasi (sesi ➔ Zod ➔ Prisma ➔ revalidatePath ➔ redirect). |
| **Operasi CRUD** | Hanya Create tiruan dan Read dari mock data. | **CRUD Lengkap pada Kedua Entitas**: Create, Read, Update, Delete penuh untuk `Target` dan `Temuan` melalui antarmuka pengguna. |
| **Validasi Sisi Server** | Validasi dasar atribut HTML5 di browser. | **Validasi Deklaratif Zod 4** (`skemaTarget`, `skemaTemuan`, `skemaMasuk`) dengan umpan balik pesan kesalahan spesifik per field (*field errors*). |
| **Integritas Transaksi** | Tidak ada dukungan transaksi. | **Transaksi Atomik** (`prisma.$transaction`) yang membuktikan *all-or-nothing rollback* saat salah satu query gagal. |
| **Otentikasi & Sesi** | Tidak ada sesi. | **Cookie Sesi Auditor Stateful** (`HttpOnly`, `SameSite=Lax`, `Max-Age=28800`) dan gerbang tepi `proxy.ts`. |
| **Otomatisasi Pengujian** | Unit test kriptografi dasar. | **Suite Pengujian Otomatis 10 Skenario** (8 CRUD + 2 Relasi Data) menggunakan runner native `node:test` (100% PASS). |

---

## 🛠️ 2. Teknologi yang Digunakan

| Kategori | Teknologi | Deskripsi |
|---|---|---|
| **Framework** | Next.js 16.4.0 (App Router) | Framework React berkinerja tinggi dengan server components, Server Actions & `proxy.ts` |
| **Bahasa** | TypeScript 5 | Pengetikan statis ketat untuk domain models, skema validasi, dan Server Actions |
| **Pustaka UI** | React 19.3.0 | Pustaka antarmuka deklaratif dengan hook form aksi modern `useActionState` & `useSyncExternalStore` |
| **Basis Data** | PostgreSQL 18.6 (Docker) | RDBMS relasional persisten tingkat enterprise berstandar ACID pada port 5432 |
| **ORM** | Prisma ORM 7.10.1 | ORM tipe ketat deklaratif Next.js dengan driver adapter `@prisma/adapter-pg` di atas driver `pg` |
| **Validasi Skema** | Zod 4.6.5 | Validasi deklaratif terpusat (`lib/skema/`) untuk target audit, temuan, dan autentikasi |
| **Styling** | Tailwind CSS v4 | Mesin CSS utility-first yang diselaraskan dengan palet 7 warna samudra & efek 3D |
| **Proteksi Server** | `server-only` | Paket resmi Next.js untuk mengunci modul sesi dan database agar tidak bocor ke peramban |
| **Autentikasi** | Better Auth `1.7.30` (`better-auth`) | Autentikasi email & kata sandi (`scrypt`) serta sesi database via adaptor Prisma 7 |
| **Tipografi / Font** | Geist & Geist Mono (Google Fonts) | Tipografi sans-serif dan monospace modern dengan keterbacaan tinggi |
| **Kriptografi** | `node:crypto` (OpenSSL backend) | AES-256-GCM, SHA-256 digest, HMAC, dan CSPRNG UUID tingkat OS berstandar FIPS 199 |
| **Ikon** | Accessible Inline SVG | Ikon yang dapat diskalakan penuh dan aksesibel dengan atribut `aria-hidden="true"` |
| **Transisi Peramban** | View Transitions API | Transisi pergantian tema gelap/terang dan rute halaman sinematik yang mulus |
| **Test Runner** | Node.js Test Runner (`node:test`) | Runner pengujian bawaan tanpa dependensi berat yang dijalankan via `tsx` |

---

## 📁 3. Struktur Aplikasi

```text
tripleemat/
├── app/                                # Halaman & Konvensi Rute Next.js 16 App Router
│   ├── globals.css                     # Arahan Tailwind v4, Palet 7 Warna Samudra, Efek 3D & Transisi
│   ├── layout.tsx                      # Root layout aplikasi dengan Navbar, Footer, & Favicon Perisai
│   ├── template.tsx                    # Pembungkus transisi halaman sinematik & top luminous beam
│   ├── loading.tsx                     # Fallback pemuatan berbasis Suspense (Server Component)
│   ├── error.tsx                       # Error boundary untuk galat tak terduga dengan retry (Client Component)
│   ├── not-found.tsx                   # Antarmuka 404 ketika notFound() atau rute tak cocok (Server Component)
│   ├── page.tsx                        # Halaman 1: Beranda Utama (Dasbor 3D Isometrik & Telemetri)
│   ├── scan/
│   │   ├── page.tsx                    # Halaman 2: Pemindai Header Keamanan & SSL (form tervalidasi Zod)
│   │   └── actions.ts                  # Server Action simpanTargetAudit (Tersimpan ke PostgreSQL)
│   ├── asvs/
│   │   └── page.tsx                    # Halaman 3: Matriks Kepatuhan OWASP ASVS v4.0.3
│   ├── masuk/
│   │   ├── page.tsx                    # Halaman Autentikasi Auditor (Deteksi Sesi Aktif)
│   │   └── actions.ts                  # Server Actions: masuk & keluar (Manajemen Cookie Sesi)
│   ├── report/
│   │   ├── layout.tsx                  # Nested Layout: Menjaga state catatan tetap persisten
│   │   ├── template.tsx                # Nested Template: Me-reset state catatan per navigasi
│   │   ├── page.tsx                    # Halaman 4: Scorecard Keamanan Eksekutif & Riwayat Audit
│   │   └── [id]/
│   │       └── page.tsx                # Rute Dinamis: Detail Laporan Audit (await params, regex, notFound)
│   └── target/
│       ├── page.tsx                    # Halaman 5: Katalog Target Audit (Server Component via connection())
│       ├── loading.tsx                 # Suspense boundary katalog target
│       ├── actions.ts                  # Server Actions: tambahTarget, ubahTarget, hapusTarget (transaksi)
│       ├── temuan-actions.ts           # Server Actions: tambahTemuan, hapusTemuan
│       └── [id]/
│           └── page.tsx                # Rincian Target & Temuan Kerentanan (FormTemuan & FormUbahTarget)
├── components/                         # Komponen Reusable Tambahan Modul 4, 5 & 6
│   ├── FormMasuk.tsx                   # Client Component form autentikasi (React 19 useActionState + ARIA)
│   ├── FormTemuan.tsx                  # Client Component form tambah temuan kerentanan (Modul 6)
│   ├── FormUbahTarget.tsx              # Client Component form ubah catatan/informasi target (Modul 6)
│   ├── KolomCatatan.tsx                # Client Component penguji persistensi state layout vs template
│   └── TautanNav.tsx                   # Client Component navigasi aktif dengan aria-current="page"
├── lib/                                # Logika Bisnis, Data Access & Validasi Skema
│   ├── data.ts                         # Server-only Data Access Layer (Kueri PostgreSQL via Prisma)
│   ├── prisma.ts                       # Singleton Prisma Client 7 (@prisma/adapter-pg, server-only)
│   ├── sesi.ts                         # Server-only Session & Cookie Engine (crypto.randomUUID)
│   ├── status-form.ts                  # Tipe data kembalian Server Action (StatusForm)
│   ├── skema.ts                        # Re-ekspor modul skema Zod
│   └── skema/                          # Skema Validasi Zod 4 Terpisah
│       ├── index.ts                    # Barrel export skema (target, masuk, temuan)
│       ├── target.ts                   # skemaTarget (Validasi 8 Atribut Target Audit)
│       ├── temuan.ts                   # skemaTemuan (Validasi Entitas Temuan Audit)
│       └── masuk.ts                    # skemaMasuk (Validasi Kredensial Email & Sandi)
├── prisma/                             # Konfigurasi & Artefak Basis Data Prisma ORM 7
│   ├── schema.prisma                   # Skema model Target, Temuan, dan enum Severity
│   ├── seed.ts                         # Skrip seed idempoten menggunakan .upsert() bertingkat
│   ├── data-awal.ts                    # Dataset awal 6 target audit sintetis & 8 temuan kerentanan
│   └── migrations/                     # Riwayat berkas migrasi SQL DDL PostgreSQL
├── prisma.config.ts                    # Konfigurasi Prisma 7 (migrations path, datasource env, seed)
├── proxy.ts                            # Pemeriksaan optimistik cookie di Next.js 16 (Tepi / Edge Gate)
├── public/
│   └── logo.png                        # Logo resmi perisai produk Tripleemat Security Assessor
├── src/
│   ├── components/
│   │   ├── ui/                         # Pustaka Komponen UI yang Dapat Digunakan Kembali (Reusable)
│   │   │   ├── Button.tsx              # Tombol 3D tactile dengan varian palet samudra
│   │   │   ├── Card.tsx                # Keluarga Card (Header, Title, Description, Content, Footer)
│   │   │   ├── Badge.tsx               # Lencana status & keparahan terpadu 7 warna samudra
│   │   │   ├── Input.tsx               # Input form tervalidasi dengan binding ARIA lengkap
│   │   │   ├── Alert.tsx               # Notifikasi status dengan role="alert"
│   │   │   ├── ProgressBar.tsx         # Bilah progres aksesibel dengan aria-valuenow
│   │   │   └── index.ts                # Barrel export komponen
│   │   └── layout/
│   │       ├── Navbar.tsx              # Navigasi responsif terintegrasi logo perisai & link /target
│   │       ├── ThemeToggle.tsx         # Pengalih tema gelap/terang mulus via View Transitions API
│   │       └── Footer.tsx              # Footer semantik dengan logo resmi & tautan modul
│   ├── data/                           # Kumpulan Data Tiruan (Mock Data)
│   │   ├── mockSecurityHeaders.ts      # Definisi header keamanan HTTP & rekomendasi remediasi
│   │   ├── mockAsvsControls.ts         # Kontrol OWASP ASVS v4.0.3 dengan pemetaan ke NIST
│   │   └── mockScans.ts                # Rekam data scan audit realistis (portal, library, siak)
│   ├── lib/
│   │   └── crypto/                     # Mesin Kriptografi Industri FIPS 199
│   └── types/
│       └── index.ts                    # Antarmuka TypeScript & tipe domain
├── security/                           # Dokumentasi Keamanan & KKS (Milestone sec-0.1)
├── docs/                               # Dokumentasi Teknis & Bukti Pengujian
│   ├── praktikum/
│   │   ├── modul-04.md                 # Dokumentasi Teknis Praktikum Modul 4 (App Router)
│   │   ├── modul-05.md                 # Dokumentasi Teknis Praktikum Modul 5 (Formulir & Sesi)
│   │   └── modul-06.md                 # Dokumentasi Teknis Praktikum Modul 6 (PostgreSQL & Prisma)
│   └── Screenshot/
│       ├── Modul4/                     # Bukti visual pengujian rute dinamis, layout, & template
│       └── Modul5/                     # Bukti visual validasi form, bypass novalidate, & cookie sesi
├── test/
│   ├── crypto.test.ts                  # Unit test kriptografi (100% lolos)
│   ├── skema.test.ts                   # Unit test validasi skema Zod 4 (10/10 lolos)
│   └── crud-modul6.test.ts             # Pengujian otomatis 10 skenario CRUD & relasi (10/10 lolos)
├── .env.example                        # Template konfigurasi kredensial lingkungan demo
├── AI_LOG.md                          # Log penggunaan Gen-AI & catatan verifikasi mandiri
├── package.json                        # Dependensi proyek dan npm scripts (termasuk test:modul6)
└── tsconfig.json                       # Konfigurasi compiler TypeScript
```

---

## 🎨 4. Sistem Desain Visual 3D & Palet 7 Warna Samudra

Aplikasi ini mengadopsi **Palet 7 Warna Samudra Baja (Oceanic Steel Harmony)** yang harmonis untuk memberikan kesan keamanan siber enterprise yang kokoh dan modern, baik pada tema terang maupun gelap:

| Lapisan | Nilai Hex | Nuansa Visual | Peran Desain dalam Antarmuka |
| :---: | :---: | :--- | :--- |
| **L1** | `#001D39` | Deepest Midnight Ocean | Latar utama kanvas mode gelap, teks heading kontras tinggi mode terang, dan jangkar bayangan 3D |
| **L2** | `#0A4174` | Deep Marine Navy | Permukaan kartu mode gelap, tombol primer mode terang, border tegas |
| **L3** | `#49769F` | Muted Steel Blue | Garis batas (*border*) pemisah antarmuka, teks sekunder keterangan |
| **L4** | `#4E8EA2` | Ocean Teal | Lencana modul (*cyan badge*), aksen fokus interaktif, garis sorotan |
| **L5** | `#6EA2B3` | Glacier Slate | Garis kontrol input, pemisah netral, teks bantu (*helper text*) |
| **L6** | `#7BBDE8` | Sky Frost Blue | Pendaran aktif (*glow highlights*), fokus ring aksesibel, bilah progres audit |
| **L7** | `#BDD8E9` | Pale Ice Cloud | Latar inset mode terang, teks tubuh mode gelap, pantulan cahaya tepi atas 3D |

### Fitur Visual & Interaksi 3D Unggulan:
* **Dasbor 3D Isometrik Hero (`.hero-3d-board`):** Papan terminal berkedalaman 3D di halaman beranda yang menampilkan telemetri konsol langsung (*live console stream*), metrik skor keamanan A+ (98/100), dan kepatuhan OWASP ASVS.
* **Gelombang Radar Pemindai (*Sonar Pulse Ring*):** Pendaran radar konsentris animasi di sekeliling logo perisai resmi ([`public/logo.png`](public/logo.png)) yang berdenyut secara halus.
* **Kisi-Kisi Perspektif 3D (*Cyber Grid Background*):** Latar belakang beraksen kisi geometris futuristik murni akselerasi GPU (`.cyber-grid-bg`) dengan *radial mask*.
* **Umpan Balik Taktil Layar Sentuh (`.touch-tactile`):** Respons fisik membal (`transform: scale(0.98)`) saat tombol atau kartu ditekan di perangkat ponsel pintar atau tablet.
* **Transisi Tema Mulus (*Smooth Crossfade*):** Peralihan mode gelap/terang tanpa kedipan kasar menggunakan **View Transitions API** (`document.startViewTransition`) dan transisi warna `400ms`.
* **Transisi Halaman Sinematik:** Sapuan sinar luminous atas (`.page-transition-progress`) dan tirai sinematik transparan (`.cinematic-page-curtain`) yang mengalir halus saat berpindah antar rute aplikasi.

---

## 🧩 5. Komponen UI Reusable

Aplikasi ini memiliki **enam komponen antarmuka (UI) modular yang dapat digunakan kembali**, terletak di [`src/components/ui/`](src/components/ui/):

### 1. `Button` ([`src/components/ui/Button.tsx`](src/components/ui/Button.tsx))
* **Tujuan:** Pemicu aksi utama pengguna dengan elevasi 3D taktil (`.btn-3d-primary`).
* **Props:** `variant` (`primary`, `secondary`, `outline`, `danger`, `ghost`), `size` (`sm`, `md`, `lg`), `isLoading` (boolean), `leftIcon`, `rightIcon`, props tombol HTML standar.
* **Fitur Aksesibilitas:** `<button>` semantik asli, atribut `aria-busy` saat memuat, ring fokus berdaya kontras tinggi `:focus-visible`, penataan gaya status dinonaktifkan (*disabled*).

### 2. `Card` ([`src/components/ui/Card.tsx`](src/components/ui/Card.tsx))
* **Tujuan:** Kontainer konten bertingkat dengan bayangan 3D (`.card-3d`) untuk metrik, formulir, temuan audit, dan modul.
* **Sub-komponen:** `CardHeader`, `CardTitle` (mendukung `as="h2" | "h3"`), `CardDescription`, `CardContent`, `CardFooter`.
* **Varian:** `default`, `glass` (efek backdrop blur), `subtle`, `glow` (sorotan batas warna cyan).

### 3. `Badge` ([`src/components/ui/Badge.tsx`](src/components/ui/Badge.tsx))
* **Tujuan:** Representasi visual status kepatuhan dan keparahan yang diselaraskan dengan palet 7 warna samudra (`brand`, `cyan`, `ok`, `warn`, `fail`).
* **Fitur Aksesibilitas:** Melampaui rasio kontras minimum WCAG 2.1 AA 4.5:1 terhadap latar belakang gelap dan terang, titik status opsional (`dot`), gaya monospace berhuruf kapital.

### 4. `Input` ([`src/components/ui/Input.tsx`](src/components/ui/Input.tsx))
* **Tujuan:** Input formulir untuk teks, URL, dan email dengan umpan balik validasi terintegrasi.
* **Props:** `label`, `error`, `helperText`, `isRequired`, `leftIcon`, `rightIcon`.
* **Fitur Aksesibilitas:** `id` unik yang dipasangkan dengan `<label htmlFor>`, `aria-invalid={!!error}`, `aria-describedby` yang menautkan pesan kesalahan atau teks bantuan, teks error dibungkus dengan `role="alert"` dan `aria-live="polite"`.

### 5. `Alert` ([`src/components/ui/Alert.tsx`](src/components/ui/Alert.tsx))
* **Tujuan:** Pesan status dan umpan balik berprioritas tinggi.
* **Props:** `variant` (`info`, `success`, `warning`, `danger`), `title`, `onDismiss`.
* **Fitur Aksesibilitas:** `role="alert"`, ikon semantik dengan `aria-hidden="true"`, tombol penutup aksesibel dengan `aria-label="Tutup notifikasi"`.

### 6. `ProgressBar` ([`src/components/ui/ProgressBar.tsx`](src/components/ui/ProgressBar.tsx))
* **Tujuan:** Tampilan progres audit dan visualisasi skor kepatuhan.
* **Props:** `value`, `max`, `label`, `showValueLabel`, `colorScheme` (`dynamic`, `cyan`, `emerald`, `amber`, `rose`), `size`.
* **Fitur Aksesibilitas:** `role="progressbar"`, `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-label`.

---

## 📝 6. Formulir, Validasi Zod 4, Server Actions & Session Cookie (Modul 5)

Pada **Milestone 3 (Pekan 5)**, sistem pemrosesan formulir ditingkatkan ke arsitektur mutasi data modern Next.js 16 berbasis **Server Actions** dan validasi deklaratif **Zod 4**:

### A. Skema Validasi Deklaratif Zod 4 (`lib/skema/`)
1. **`skemaTarget` (`lib/skema/target.ts`):** Memvalidasi 8 atribut target audit:
   - `label`: `string` (`.trim().min(3).max(80)`).
   - `targetUrl`: `string` (wajib protokol `http://` atau `https://`, domain bertitik FQDN).
   - `auditScope`: `enum` (`"standard" | "full" | "ssl-only"`).
   - `asvsLevel`: `enum` (`"L1" | "L2" | "L3"`).
   - `intervalJam`: `number` opsional (dipreproses string kosong $\rightarrow$ `undefined`, integer 1–168).
   - `auditorEmail`: `string` opsional (dipreproses string kosong $\rightarrow$ `undefined`, format email RFC).
   - `notifyOnComplete`: `boolean` (`z.stringbool().default(false)` untuk checkbox FormData).
   - `notes`: `string` opsional (maksimal 300 karakter).
2. **`skemaMasuk` (`lib/skema/masuk.ts`):** Memvalidasi kredensial login auditor (`email` valid, `kataSandi` $\ge 8$ karakter).

### B. Alur Mutasi Server Action 5-Tahap Berurutan
Server Action [`app/scan/actions.ts`](app/scan/actions.ts) dan [`app/masuk/actions.ts`](app/masuk/actions.ts) mengimplementasikan urutan mutasi ketat:
```text
[1. Verifikasi Sesi] ──► [2. Validasi Bentuk (Zod safeParse)] ──► [3. Validasi Semantik (Cek Duplikat)]
                                                                                  │
  [Pengalihan Rute (redirect)] ◄── [5. revalidatePath] ◄── [4. Mutasi Data (try-catch)]
```
* **Aturan Khusus Next.js:** Pemanggilan `revalidatePath()` dan `redirect()` wajib dieksekusi **di luar blok `try-catch`** karena Next.js memanfaatkan exception internal untuk pengalihan navigasi.

### C. Manajemen Sesi Kriptografis & Cookie (`lib/sesi.ts`)
* **Stateful Server Session:** Menggunakan `crypto.randomUUID()` berstandar FIPS 199 yang disimpan dalam memori server terisolasi.
* **Perlindungan `server-only`:** Menjamin fungsi pembacaan/penulisan cookie tidak pernah bocor ke bundel JavaScript klien.
* **Konfigurasi Cookie:**
  - `HttpOnly: true` — Melindungi cookie dari serangan pencurian sesi berbasis XSS (`document.cookie` selalu kosong `""`).
  - `SameSite: "lax"` — Menahan serangan pemalsuan permintaan lintas situs (CSRF).
  - `Max-Age: 28800` — Sesi otomatis kedaluwarsa setelah jam kerja auditor (8 jam).
  - `Path: "/"` — Token sesi konsisten untuk seluruh rute aplikasi.
* **Penyaring Gerbang Tepi (`proxy.ts`):** Menggantikan `middleware.ts` di Next.js 16 untuk pemeriksaan optimistik cookie pada rute terproteksi `/scan` sebelum peramban merender halaman.

### Pesan Kesalahan Validasi Spesifik
| Kolom | Kondisi | Pesan Kesalahan yang Jelas |
|---|---|---|
| **Target URL** | Input kosong | *"Target URL is required. Please specify a web application endpoint to audit."* |
| **Target URL** | Tanpa `http://` atau `https://` | *"Invalid protocol. Target URL must begin with https:// or http:// (e.g., https://portal.kampus.ac.id)."* |
| **Target URL** | Format domain tidak valid | *"Invalid domain name. Please include a valid hostname (e.g., https://example.com)."* |
| **Auditor Email** | Format email tidak valid | *"Invalid email format. Please provide a valid address (e.g., auditor@kampus.ac.id) or clear the field."* |

---

## 📊 7. Arsitektur Data Tiruan (Mock Data)

Semua data tiruan bertipe kuat (*strongly typed*) melalui antarmuka TypeScript dan diorganisasikan di dalam [`src/data/`](src/data/):

1. **[`mockSecurityHeaders.ts`](src/data/mockSecurityHeaders.ts):**
   - 8 header keamanan utama: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`.
   - Menyertakan nilai aktual, nilai yang diharapkan, status, tingkat keparahan (*severity*), dan instruksi remediasi perbaikan yang dapat langsung diterapkan.

2. **[`mockAsvsControls.ts`](src/data/mockAsvsControls.ts):**
   - Mencakup 15 kontrol representatif di seluruh bab OWASP ASVS v4.0.3 (V1 Arsitektur, V2 Autentikasi, V3 Manajemen Sesi, V5 Validasi & Sanitasi, V6 Kriptografi, V9 Komunikasi).
   - Memetakan setiap kontrol ke kontrol NIST SP 800-53 (misalnya SC-8, SC-13, IA-5, AC-6) dan sasaran FIPS 199.

3. **[`mockScans.ts`](src/data/mockScans.ts):**
   - Tiga profil target pengujian yang berbeda:
     - `https://portal.kampus.ac.id` (Skor: 82/100, Peringkat B — postur moderat)
     - `https://library.kampus.ac.id` (Skor: 94/100, Peringkat A — postur kokoh/hardened)
     - `https://legacy-siak.kampus.ac.id` (Skor: 48/100, Peringkat F — cipher lama rentan & header keamanan tidak lengkap)

---

## 📱 8. Implementasi Desain Responsif & Layar Sentuh

Antarmuka dirancang dengan filosofi *mobile-first* yang mengutamakan kenyamanan pengguna ponsel, tablet, maupun monitor desktop beresolusi tinggi:

| Breakpoint | Target Lebar Layar | Tata Letak & Adaptasi Responsif |
|---|---|---|
| **Mobile** | $\le 640\text{px}$ | • Tata letak tumpuk satu kolom (*single-column stacked*).<br>• Tombol ramah sentuhan selebar layar (target sentuh $\ge 44\text{px}$).<br>• Menu laci navigasi hamburger mobile (`#mobile-menu-toggle`).<br>• Tabel temuan audit dan kartu metrik yang dapat digeser secara horizontal.<br>• Tipografi proporsional (`text-xl` hingga `text-2xl`). |
| **Tablet** | $768\text{px}$ (`md:`) | • Tata letak grid dua kolom untuk statistik dan showcase modul.<br>• Lencana metrik berdampingan dengan jarak padding proporsional ($1.5\text{rem}$ / $24\text{px}$).<br>• Bar navigasi horizontal yang ringkas dan kontrol pengalih tema yang mudah dijangkau. |
| **Desktop** | $\ge 1024\text{px}$ (`lg:`) | • Tata letak multi-kolom (sistem grid 12 kolom pada `/scan` dan `/report`).<br>• Konfigurasi audit berdampingan yang persisten dengan panel telemetri konsol waktu nyata.<br>• Efek rotasi isometrik 3D penuh dan pendaran spotlight kursor (`.spotlight-card`).<br>• Batasan lebar maksimum (`max-w-7xl` / $1280\text{px}$) demi keterbacaan yang ergonomis. |

### Penanganan Khusus Perangkat Sentuh (Tablet & Mobile):
1. **Pencegahan Pemotongan Teks 3D (3D Flattening on Touch):** Pada layar sentuh atau resolusi $< 1024\text{px}$, transformasi 3D `perspective` dan `rotateX/rotateY` otomatis dinetralkan (`transform: none !important;`) melalui media query `@media (max-width: 1023px), (hover: none)` agar teks dan elemen tidak terpotong (*clipped*) atau memicu scrollbar horizontal tak diinginkan. Kedalaman visual tetap dipertahankan melalui bayangan bertingkat (*multi-layered shadow*).
2. **Umpan Balik Taktil Layar Sentuh (`.touch-tactile`):** Memberikan animasi mikro kompresi fisik elastis (`:active { transform: scale(0.98); }`) saat tombol atau kartu ditekan dengan jari, menghadirkan nuansa aplikasi native.

---

## ♿ 9. Aksesibilitas Web (WCAG 2.1 AA)

Untuk memenuhi tolok ukur aksesibilitas modern tingkat institusional, platform ini mengimplementasikan:

* **Struktur HTML Semantik:** Disusun menggunakan `<header>`, `<nav>`, `<main id="main-content">`, `<section>`, `<article>`, `<aside>`, dan `<footer role="contentinfo">`.
* **Hierarki Heading Tunggal:** Tepat satu `<h1>` per halaman, diikuti oleh hubungan hierarkis induk-anak `<h2>` dan `<h3>` yang logis tanpa loncatan level.
* **Tautan Langsung ke Konten Utama (Skip to Main Content):** Tautan pintasan keyboard (`focus:not-sr-only`) yang ditempatkan di posisi teratas pada [`Navbar.tsx`](src/components/layout/Navbar.tsx) sehingga pengguna keyboard dapat melompati navigasi header secara langsung menuju `#main-content`.
* **Aksesibilitas Formulir:** Semua input ditautkan secara eksplisit via `htmlFor` dan `id`. Status validasi dinamis dikomunikasikan melalui `aria-invalid`, `aria-required`, dan `aria-describedby`.
* **ARIA Live Regions:** Peringatan kesalahan dan pembaruan progres audit menggunakan `role="alert"` dan `aria-live="polite"`.
* **Kontras Warna Standar WCAG:** Seluruh teks foreground memenuhi rasio kontras minimum WCAG AA (minimal $4.5:1$ untuk teks biasa, $3:1$ untuk heading besar) terhadap palet 7 warna samudra baik mode gelap (`#001D39`) maupun mode terang (`#F4F8FB`).
* **Visibilitas Fokus:** Ring fokus 2px berwarna cyan langit (`#7BBDE8` / `#22d3ee`) yang jelas pada seluruh elemen interaktif melalui pseudo-class `:focus-visible`.

---

## 🧪 10. Kebutuhan Pengujian & Bukti Uji

### Pengujian Unit Skema Validasi Zod (10 Kasus Uji)
Pengujian unit otomatis untuk skema deklaratif Zod 4 di [`test/skema.test.ts`](test/skema.test.ts) dijalankan langsung menggunakan test runner native Node.js (`node:test`) dan `tsx`:

```bash
npx tsx test/skema.test.ts
```

| # | Skenario Kasus Uji Skema Zod | Parameter Input Uji | Ekspektasi | Hasil Pengujian | Status |
|---|---|---|---|---|:---:|
| 1 | **Label Valid** | Label 3–80 karakter, spasi diapit | `safeParse().success === true`, spasi ditrim rapi | Berhasil tervalidasi & sanitasi | **PASS** |
| 2 | **Label Tidak Valid** | String kosong `""` atau `< 3` karakter | `safeParse().success === false`, galat label muncul | Ditolak dengan pesan jelas | **PASS** |
| 3 | **Target URL Valid** | `https://portal.kampus.ac.id/siak` | `safeParse().success === true`, URL utuh | Berhasil tervalidasi | **PASS** |
| 4 | **Target URL Protokol Salah** | `ftp://portal.kampus.ac.id` / `portal.id` | Ditolak, wajib diawali `http://` atau `https://` | Ditolak dengan pesan protokol | **PASS** |
| 5 | **Target URL Domain Rusak** | `https://portal_kampus_tanpa_dot` | Ditolak, wajib memiliki hostname bertitik (FQDN) | Ditolak dengan pesan hostname | **PASS** |
| 6 | **Audit Scope Enum Valid** | `"standard"`, `"full"`, `"ssl-only"` | `safeParse().success === true`, tolak nilai sembarang | Diterima untuk ketiga nilai legal | **PASS** |
| 7 | **ASVS Level Enum Valid** | `"L1"`, `"L2"`, `"L3"` | `safeParse().success === true`, tolak level selain itu | Diterima untuk ketiga level | **PASS** |
| 8 | **Interval Jam Preprocessing** | String kosong `""` $\rightarrow$ `undefined`, integer 1–168 | Nilai kosong diabaikan, rentang 1–168 diizinkan | Berhasil diproses & tervalidasi | **PASS** |
| 9 | **Auditor Email Preprocessing** | String kosong `""` $\rightarrow$ `undefined`, format RFC valid | String kosong aman, format email valid diterima | Berhasil diproses & tervalidasi | **PASS** |
| 10 | **Skema Masuk Autentikasi** | Email valid + Sandi $\ge 8$ karakter | `safeParse().success === true`, tolak sandi pendek | Kredensial valid diterima | **PASS** |

> **Hasil Eksekusi:** `10 / 10 tests passed (100% SUCCESS, 0 failed)`.

---

### Verifikasi Rute Dinamis, Error Handling, & Siklus Hidup (Modul 4)

Pengujian arsitektur Next.js 16 App Router pada Milestone Pekan 4 (Modul 4) didokumentasikan secara rinci di [`docs/praktikum/modul-04.md`](docs/praktikum/modul-04.md):

| # | Skenario Pengujian | Rute / Komponen | Perilaku yang Diharapkan | Hasil Pengujian | Status |
|---|---|---|---|---|:---:|
| 1 | **Rute Dinamis Valid** | `/report/scan-2025-001` | Mengurai parameter asinkron `await params`, memanggil `cariLaporan()` dari modul data aman `lib/data.ts` (`server-only`), menampilkan detail audit lengkap | Header audit, skor 82, temuan kerentanan, dan rekomendasi berhasil ditampilkan | **PASS** |
| 2 | **Validasi Regex & 404** | `/report/scan-999` atau format non-regex | Menolak ID yang tidak sesuai pola `/^scan-\d{4}-\d{3}$/` atau data tidak ditemukan dengan memanggil `notFound()` | Menampilkan antarmuka khusus 404 (`app/not-found.tsx`) dengan link kembali ke Beranda | **PASS** |
| 3 | **Persistensi State Layout** | `app/report/layout.tsx` (`KolomCatatan`) | Input catatan pada layout mempertahankan nilainya saat navigasi antar laporan (`/report` ➔ `/report/scan-2025-001`) | Nilai input tetap tersimpan (*persistent*), instance komponen layout tidak di-remount | **PASS** |
| 4 | **Reset State Template** | `app/report/template.tsx` (`KolomCatatan`) | Input catatan pada template di-remount dan dikosongkan ulang setiap pergantian rute anak | Nilai input ter-reset ke string kosong, instance komponen template dibuat baru | **PASS** |
| 5 | **Suspense Loading Fallback** | `loading.tsx` / Suspense | Menampilkan animasi skeleton/spinner saat data laporan sedang di-resolve secara asinkron | Loading state muncul sebelum data siap, mencegah layout shift | **PASS** |
| 6 | **Error Boundary Recovery** | `error.tsx` (`"use client"`) | Menangkap runtime error tak terduga dan menyediakan tombol "Coba Lagi" (`reset()`) | Galat terisolasi tanpa merusak root layout dan navigasi | **PASS** |
| 7 | **Navigasi Aktif Aksesibel** | `TautanNav.tsx` (`usePathname`) | Menandai tab navigasi aktif dengan kelas visual tersorot dan atribut `aria-current="page"` | Screen reader mengumumkan halaman aktif, indikator visual cyan menyala | **PASS** |

---

### Laporan Audit Aksesibilitas Lighthouse

Pengujian dilakukan menggunakan Google Chrome Lighthouse di seluruh rute aplikasi untuk memverifikasi kepatuhan terhadap standar aksesibilitas WCAG 2.1 Level AA:

| Halaman yang Diuji | Rute | Skor Aksesibilitas | Status | Verifikasi Kunci |
|---|---|:---:|:---:|---|
| **Halaman Laporan Eksekutif** | `/report` | **96 / 100** | ✅ **MELAMPAUI TARGET** | `<main>` semantik, lencana kontras tinggi, struktur tabel, tombol aksesibel |
| **Halaman Beranda / Landing Page** | `/` | **96 / 100** | ✅ **MELAMPAUI TARGET** | `<h1>` tunggal, tautan Skip link, tab ARIA deskriptif, navigasi keyboard |
| **Halaman Pemindai Keamanan** | `/scan` | **95 / 100** | ✅ **MELAMPAUI TARGET** | Label aksesibel, `role="alert"`, inline errors, `role="progressbar"` |
| **Halaman Matriks OWASP ASVS** | `/asvs` | **95 / 100** | ✅ **MELAMPAUI TARGET** | Input pencarian berlabel, tombol toggle status aksesibel, landmark jelas |

---

## 🚀 11. Panduan Menjalankan Proyek

### Prasyarat
* **Node.js** v20+ atau v24 LTS
* **npm** v10+
* **Docker Desktop** (untuk container PostgreSQL 18)

### Opsi A: Menjalankan dengan Docker Compose (Hardened Staging Runtime)

```bash
# Bangun dan jalankan seluruh container terisolasi (App non-root UID 1001 + DB internal)
docker compose up -d --build

# Verifikasi status container
docker compose ps

# Verifikasi user non-root dan kapabilitas kernel nol
docker compose exec app id
docker compose exec app grep CapEff /proc/1/status

# Uji negatif immutabilitas filesystem
docker compose exec app touch /app/uji
```

### Opsi B: Panduan Langkah demi Langkah (Localhost Development)

```bash
# 1. Masuk ke direktori proyek
cd tripleemat

# 2. Pasang seluruh dependensi yang diperlukan
npm install

# 3. Jalankan container basis data PostgreSQL 18 via Docker
docker run --name pg-praktikum \
  -e POSTGRES_USER=praktikum \
  -e POSTGRES_PASSWORD=lokal-saja-123 \
  -e POSTGRES_DB=produk \
  -p 5432:5432 -d postgres:18

# 4. Salin file environment lokal (jika belum ada)
cp .env.example .env

# 5. Terapkan migrasi schema database
npx prisma migrate dev --name init

# 6. Generate Prisma Client bertipe ke generated/prisma
npx prisma generate

# 7. Jalankan seeding data awal sintetis (idempoten via upsert)
npx prisma db seed

# 8. Jalankan server pengembangan Next.js
npm run dev
```

Buka peramban Anda dan akses: **[http://localhost:3000](http://localhost:3000)**

### Skrip Pengujian & Validasi Kualitas

```bash
# 1. Jalankan pengujian kriptografi terintegrasi T1 -> T2 & AEAD (22 pengujian lulus 100%)
npm run test:crypto

# 1b. Jalankan pengujian tanda tangan digital Ed25519 (Checkpoint 1 Minggu 9)
npx tsx --test test/tanda.test.ts

# 1c. Jalankan pengujian alur utama hibrida & terintegrasi (Checkpoint 2 Minggu 10 - 7 skenario)
npx tsx --test test/alur.test.ts

# 1d. Jalankan pengujian siklus hidup kunci, rotasi, pencabutan, & audit arsip (Checkpoint 3 Minggu 11 - 6 skenario)
npx tsx --test test/registri.test.ts

# 1e. Jalankan seluruh suite kriptografi v0.1 - v0.3 sekaligus (40 pengujian lulus 100%)
npx tsx --test test/crypto.test.ts test/tanda.test.ts test/alur.test.ts test/registri.test.ts

# 1f. Jalankan pengujian otomatis PAW v0.3 (Vitest: unit & integrasi, 7 file / 31 test)
npx vitest run

# 1g. Validasi spesifikasi OpenAPI 3.1 (docs/api/openapi.yaml)
npx @redocly/cli lint docs/api/openapi.yaml

# 1h. Jalankan pengujian E2E Playwright (pastikan dev server & DB uji berjalan)
npx playwright test

# 2. Bangkitkan master key CSPRNG 256-bit di luar repositori (~/.tripleemat/audit.key)
npm run crypto:cli keygen

# 2b. Alur tanda tangan digital Ed25519 (Checkpoint 1 Minggu 9)
npx tsx src/lib/crypto/cli.ts sign-keygen
npx tsx src/lib/crypto/cli.ts sign <file-laporan.json>
npx tsx src/lib/crypto/cli.ts verify-sig <file-laporan.json> <tanda-tangan-hex> <publik-hex>

# 2c. Alur utama hibrida terintegrasi & manajemen kunci (v0.3)
npx tsx src/lib/crypto/cli.ts server-keygen
npx tsx src/lib/crypto/cli.ts rotasi data/registri.json auditor-01 <publik-auditor-hex>
npx tsx src/lib/crypto/cli.ts kirim <file-laporan.json> <target-id> <auditor-id> <publik-server-hex> > paket.b64
npx tsx src/lib/crypto/cli.ts terima paket.b64 <target-id> <auditor-id> <publik-auditor-hex>
npx tsx src/lib/crypto/cli.ts cabut data/registri.json auditor-01 1 2026-12-03T00:00:00Z

# 3. Jalankan pengujian 10 Skenario CRUD & Relasi Modul 6 (Tugas 2)
npm run test:modul6

# 2. Jalankan pengujian unit skema validasi Zod 4 (10 kasus uji)
npx tsx test/skema.test.ts

# 3. Jalankan pengujian unit mesin kriptografi FIPS 199
npm run test:crypto

# 4. Jalankan pemeriksaan tipe statis TypeScript ketat (0 error)
npx tsc --noEmit

# 5. Jalankan analisis linter kode ESLint (0 warning, 0 error)
npm run lint

# 6. Kompilasi build produksi Next.js
npm run build
```

---

## 🔐 Kriptografi Kunci Publik, Hibrida, & Manajemen Kunci — Tugas 3 (`v0.3`)

Tripleemat mengintegrasikan tanda tangan digital **Ed25519**, enkripsi hibrida **X25519 + HKDF-SHA256 + AES-256-GCM**, dan **registri kunci berversi (`kid`)** ke dalam satu alur utama ([alur.ts](src/lib/crypto/alur.ts), [registri.ts](src/lib/crypto/registri.ts)). Rancangan lengkap dan perbandingan alternatif terdokumentasi di [KEPUTUSAN.md](KEPUTUSAN.md).

`validasi + kanonisasi (T1) → tanda tangan Ed25519 (auditor) → bungkus hibrida X25519+AES-GCM (server) → buka amplop → validasi isi → cek status kunci di registri → verifikasi tanda tangan (server)`

### Tabel Peran Kunci (6 Kunci dalam Alur Utama)

| Kunci | Jenis | Dipegang | Dipakai Untuk | Disimpan |
| --- | --- | --- | --- | --- |
| **Ed25519 privat auditor** | Privat | Auditor | Menandatangani laporan kanonis (T1) | `~/.tripleemat/auditor-ed25519.key` (`0o600`, luar repo) |
| **Ed25519 publik auditor** | Publik | Server | Memverifikasi asal & nirsangkal laporan | Registri berversi `kid` ([registri.ts](src/lib/crypto/registri.ts)) |
| **X25519 privat server** | Privat | Server | Membuka amplop paket hibrida | `~/.tripleemat/server-x25519.key` (`0o600`, luar repo) |
| **X25519 publik server** | Publik | Auditor | Membungkus paket hanya untuk server | Konfigurasi auditor |
| **X25519 sementara (`epk`)** | Privat, sekali pakai | Auditor | Kesepakatan kunci per paket (32 B) | Tidak disimpan (dibuang setelah kirim) |
| **AES-256-GCM (per paket)** | Simetris | Auditor + Server (per paket) | Kerahasiaan + integritas isi + AAD `targetId` | Tidak disimpan (diturunkan HKDF) |

### Manfaat Fitur Bagian B (Sebelum vs Sesudah `v0.3`)

| Kejadian | Sebelum (`v0.2` / manual) | Sesudah (`v0.3` Registri Berversi) |
| --- | --- | --- |
| Kunci auditor dirotasi (`kid=1 → 2`) | Arsip lama gagal diverifikasi jika kunci ditimpa | Arsip lama `kid=1` tetap **`SAH`**; paket baru pakai `kid=1` **ditolak** |
| Kunci auditor bocor & dicabut (`sejak`) | Tidak bisa menandai kiriman sejak waktu bocor | Paket baru **ditolak**; kiriman di arsip sejak `sejak` ditandai **`MENCURIGAKAN`** |
| Isi arsip diubah orang dalam | Terdeteksi per segel tanpa status terpusat | `auditArsip()` melaporkan **`RUSAK`** secara deterministik |

### Keterbatasan Jujur (`v0.3`)
1. **Replay paket:** Paket sah yang dikirim ulang masih dapat diterima dua kali karena belum ada penyimpanan nomor urut/nonce kiriman di server.
2. **Kunci server statis:** Jika kunci privat X25519 server bocor di masa depan, paket lama ke server tersebut dapat dibuka (*tanpa server-side forward secrecy*).
3. **Integritas registri:** Siapa pun yang memiliki akses tulis ke berkas registri JSON dapat mendaftarkan kunci baru (belum ada tanda tangan CA/X.509 pada registri — rencana lanjutan `v1.0`).

---

## 📚 12. Dokumentasi Praktikum Terkait

* **Laporan Praktikum Modul 5 (Formulir, Validasi, Server Action, Sesi & Cookie):** [`docs/praktikum/modul-05.md`](docs/praktikum/modul-05.md) — Dokumentasi komprehensif implementasi formulir mutasi Server Action, skema validasi Zod 4 (`skemaTarget`, `skemaMasuk`), proteksi cookie sesi `HttpOnly` berstandar FIPS 199, penapisan rute `proxy.ts`, 10 matriks pengujian otomatis, serta 5 tangkapan layar pengujian teknis.
* **Laporan Praktikum Modul 4 (Next.js App Router):** [`docs/praktikum/modul-04.md`](docs/praktikum/modul-04.md) — Mengulas implementasi rute dinamis `/report/[id]`, klasifikasi Server vs Client Component, observasi perbedaan siklus hidup layout vs template, pembatasan eksekusi kode melalui `server-only`, serta 4 bukti tangkapan layar pengujian.
* **Rangkuman Proyek & Kriptografi:** [`Rangkuman Tripleemat.md`](Rangkuman%20Tripleemat.md) — Ringkasan eksekutif dan implementasi modul kriptografi FIPS 199.
* **Inventaris Aset Keamanan:** [`security/asset-inventory.md`](security/asset-inventory.md) — Tabel penilaian dampak CIA FIPS 199.
* **Model Ancaman STRIDE:** [`security/threat-modeling.md`](security/threat-modeling.md) — Analisis batas kepercayaan dan mitigasi ancaman.
* **Log Penggunaan Gen-AI:** [`AI_LOG.md`](AI_LOG.md) — Transparansi peran AI dan verifikasi mandiri pengembang.

---

## 🔒 Keamanan & Transparansi AI

* **Tidak Ada Kredensial Rahasia:** Repositori ini tidak memuat private key, API secret, maupun kredensial produksi nyata.
* **Hanya Data Sintetis:** Seluruh domain target audit (`kampus.ac.id`) dan laporan pemindaian menggunakan data tiruan sintetis.
* **Keterbukaan AI:** Seluruh interaksi pair-programming AI dan verifikasi mandiri manusia didokumentasikan secara transparan dalam [`AI_LOG.md`](AI_LOG.md).

