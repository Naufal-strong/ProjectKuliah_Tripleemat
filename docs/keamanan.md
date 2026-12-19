# Matriks Keamanan dan Akses — Tripleemat

## Matriks Akses Modul 10

Izin yang tidak tercantum ditolak (**deny by default**).

| Resource:aksi | Tamu | PENGGUNA | ADMIN | Aturan tambahan |
|---|:---:|:---:|:---:|---|
| `asvs:lihat` | Ya | Ya | Ya | Data kontrol ASVS bersifat informatif. |
| `scan:buat` | Ya | Ya | Ya | Pemindaian pasif non-intrusif. |
| `target:lihat` | Tidak | Ya | Ya | PENGGUNA hanya melihat target milik sendiri. |
| `target:buat` | Tidak | Ya | Ya | `pemilikId` selalu berasal dari sesi. |
| `target:ubah` | Tidak | Ya | Ya | PENGGUNA hanya mengubah target milik sendiri. |
| `target:hapus` | Tidak | Ya | Ya | PENGGUNA hanya menghapus target milik sendiri. |
| `target:kelola-semua` | Tidak | Tidak | Ya | ADMIN dapat mengelola semua target. |
| `temuan:lihat` | Tidak | Ya | Ya | Mengikuti kepemilikan target induk. |
| `temuan:buat` | Tidak | Ya | Ya | Mengikuti kepemilikan target induk. |
| `temuan:ubah` | Tidak | Ya | Ya | Mengikuti kepemilikan target induk. |
| `temuan:hapus` | Tidak | Ya | Ya | Mengikuti kepemilikan target induk. |
| `pengguna:lihat` | Tidak | Tidak | Ya | Hanya ADMIN. |
| `pengguna:ubah-peran` | Tidak | Tidak | Ya | Hanya operasi administratif. |
| `master-key:baca` | Tidak | Tidak | Tidak | Tidak tersedia melalui halaman/API publik. |

## Kepemilikan

Selain ADMIN, query target wajib memakai filter `pemilikId` dari sesi. Nilai `pemilikId` tidak diterima dari form. Target milik pengguna lain menghasilkan `404` agar keberadaan objek tidak terkonfirmasi.

## Kode Penolakan

- `401 Unauthorized`: tidak ada sesi valid.
- `403 Forbidden`: sesi valid, tetapi peran tidak memiliki izin.
- `404 Not Found`: objek tidak ada atau berada di luar cakupan kepemilikan.
