#!/usr/bin/env bash
set -euo pipefail

# Simulasi DET-02: Probing IDOR PATCH Target Milik Pengguna Lain
# Menggunakan akun uji sintetis budi@contoh.test (PENGGUNA) ke target milik Ani.
TARGET_URL="${TARGET_URL:-http://localhost:3000}"
TARGET_ID="${TARGET_ID:-scan-2026-001}"
COOKIE_JAR=".lab/budi-simulasi.txt"

mkdir -p .lab

echo "1. Login sebagai budi@contoh.test..."
LOGIN_CODE=$(curl -sk -o /dev/null -w "%{http_code}" \
  -c "$COOKIE_JAR" \
  -H "Content-Type: application/json" \
  -d '{"email":"budi@contoh.test","password":"Lab-Budi2026!"}' \
  "${TARGET_URL}/api/auth/sign-in/email")
echo "   Status login: HTTP ${LOGIN_CODE}"

echo "2. Mengirim 4 permintaan PATCH IDOR ke /api/v1/target/${TARGET_ID}..."
for i in $(seq 1 4); do
  CODE=$(curl -sk -o /dev/null -w "%{http_code}" \
    -b "$COOKIE_JAR" \
    -X PATCH \
    -H "Content-Type: application/json" \
    -d "{\"label\":\"Ubah IDOR ${i}\"}" \
    "${TARGET_URL}/api/v1/target/${TARGET_ID}")
  echo "   PATCH ${i}: HTTP ${CODE} (harapan: 404 + log akses_ditolak)"
done
echo "Selesai. Periksa log JSON akses_ditolak dan alert DET-02 di Grafana/Loki."
