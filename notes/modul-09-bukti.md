# Catatan Bukti Pengujian Modul 9 (Sementara)

## Bagian 1 — Layanan Eksternal (`GET /api/v1/cuaca`)

### 1. Kondisi Normal (`200 OK` + `cache-control: no-store`)
```http
HTTP/1.1 200 OK
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
cache-control: no-store
content-type: application/json
Date: Sat, 05 Dec 2026 08:04:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"suhuC":31.5,"waktu":"2026-12-05T15:00"}
```

### 2. Kondisi Layanan Gagal (`503 Service Unavailable` + `application/problem+json`)
`CUACA_API_URL` diubah sementara ke `https://api.open-meteo.invalid/v1/forecast`:
```http
HTTP/1.1 503 Service Unavailable
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
content-type: application/problem+json
Date: Sat, 05 Dec 2026 08:05:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"about:blank","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat."}
```

Log terminal server:
```text
cuaca: gagal TypeError
```

---

## Bagian 4 & 5 — Pengujian Otomatis Vitest (`npm run test:run`)

### 1. Semua Uji Lulus (23/23 Passed)
```text
 ✓ tests/api/target-id.test.ts (9 tests)
 ✓ tests/api/target.test.ts (8 tests)
 ✓ tests/eksternal/cuaca.test.ts (4 tests)
 ✓ tests/api/cuaca.test.ts (2 tests)

 Test Files  4 passed (4)
      Tests  23 passed (23)
```

### 2. Bukti Uji Mutasi (Status Validasi `POST` Diubah Sementara `422` -> `400`)
```text
 FAIL  tests/api/target.test.ts > POST /api/v1/target menolak masukan salah > label kosong -> NaN
 FAIL  tests/api/target.test.ts > POST /api/v1/target menolak masukan salah > auditScope di luar pilihan -> NaN
 FAIL  tests/api/target.test.ts > POST /api/v1/target menolak masukan salah > asvsLevel di luar pilihan -> NaN
AssertionError: expected 400 to be 422 // Object.is equality

- Expected
+ Received

- 422
+ 400
```
Setelah kode dikembalikan ke `galatValidasi(hasil.error)`, seluruh 23 uji kembali lulus (`23 passed`).
