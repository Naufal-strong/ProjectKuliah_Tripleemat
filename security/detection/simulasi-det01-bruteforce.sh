#!/usr/bin/env bash
set -euo pipefail

# Simulasi DET-01: Brute Force Login Gagal (hanya ke produk sendiri dengan akun uji)
TARGET_URL="${TARGET_URL:-http://localhost:3000}"

echo "Menjalankan simulasi DET-01 ke ${TARGET_URL}/api/auth/sign-in/email..."
for i in $(seq 1 6); do
  CODE=$(curl -sk -o /dev/null -w "%{http_code}" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"budi@contoh.test\",\"password\":\"salah-simulasi-${i}\"}" \
    "${TARGET_URL}/api/auth/sign-in/email")
  echo "Percobaan ${i}: HTTP ${CODE}"
done
echo "Selesai. Periksa log JSON login_gagal dan alert DET-01 di Grafana/Loki."
