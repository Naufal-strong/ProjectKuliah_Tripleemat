#!/usr/bin/env bash
set -euo pipefail

# Simulasi DET-03: Port Probing ke Port Tertutup VM (dari laptop ke VM sendiri)
VM_IP="${VM_IP:-192.168.56.10}"

echo "Menjalankan simulasi DET-03 (port probing ke ${VM_IP})..."
for port in 5432 3000 8080 23 3306; do
  echo -n "Port ${port}: "
  nc -zv -w 1 "$VM_IP" "$port" 2>&1 || true
done
echo "Selesai. Periksa /var/log/ufw.log dan alert DET-03 di Grafana/Loki."
