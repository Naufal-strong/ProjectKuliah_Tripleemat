import fs from 'node:fs';
import { buatBerkasKunci, muatKunci } from './kunci';
import { segelLaporan, verifikasiLaporan } from './vault';
import {
    buatPasanganEd25519,
    muatKunciPrivatEd25519,
    tandatanganiLaporan,
    verifikasiTandaTanganLaporan,
} from './tanda';
import { buatPasanganX25519, muatKunciPrivatX25519 } from './hibrida';
import { kirimLaporanAudit, terimaLaporanAudit } from './alur';
import { cabutKunci, muatRegistri, rotasiKunci, simpanRegistri } from './registri';

function printHelp() {
    console.log(`
🛡️ Tripleemat Cryptographic CLI (Milestone v0.2 / Checkpoint 1 v0.3)
Penggunaan:
  npx tsx src/lib/crypto/cli.ts keygen [lokasi-file]
      Membangkitkan master key 32-byte CSPRNG dan menyimpannya di luar repositori.
      Default: ~/.tripleemat/audit.key (izin 0o600 / profil pengguna)

  npx tsx src/lib/crypto/cli.ts seal <file-laporan.json> [lokasi-kunci]
      Menyegel laporan audit dengan Kanonisasi (T1), SHA-256 (T1), dan HMAC-SHA256 (T2).

  npx tsx src/lib/crypto/cli.ts verify <file-laporan.json> <segel-hmac> [lokasi-kunci]
      Memverifikasi keaslian dan integritas laporan audit secara fail-closed.

  npx tsx src/lib/crypto/cli.ts sign-keygen [lokasi-kunci-privat]
      Membangkitkan pasangan kunci Ed25519 (kunci privat disimpan di luar repo, izin 0o600).

  npx tsx src/lib/crypto/cli.ts sign <file-laporan.json> [lokasi-kunci-privat]
      Menandatangani laporan audit (kanonisasi T1 + Ed25519) di sisi auditor.

  npx tsx src/lib/crypto/cli.ts verify-sig <file-laporan.json> <tanda-tangan-hex> <publik-hex>
      Memverifikasi tanda tangan Ed25519 di sisi server hanya memakai kunci publik.

  npx tsx src/lib/crypto/cli.ts server-keygen [lokasi-kunci-privat]
      Membangkitkan pasangan kunci X25519 server (~/.tripleemat/server-x25519.key, 0o600).

  npx tsx src/lib/crypto/cli.ts kirim <file-laporan.json> <target-id> <auditor-id> <publik-server-hex> [kunci-auditor]
      Alur utama: kanonisasi (T1) -> tanda tangan Ed25519 -> bungkus hibrida X25519+AES-GCM.

  npx tsx src/lib/crypto/cli.ts terima <file-paket.b64> <target-id> <auditor-id> <publik-auditor-hex> [kunci-server]
      Alur utama server: buka amplop hibrida -> validasi isi -> verifikasi tanda tangan Ed25519.

  npx tsx src/lib/crypto/cli.ts rotasi <file-registri.json> <auditor-id> <publik-baru-hex>
      Mendaftarkan atau merotasi kunci Ed25519 auditor (kunci lama jadi nonaktif, tidak ditimpa).

  npx tsx src/lib/crypto/cli.ts cabut <file-registri.json> <auditor-id> <kid> <sejak-iso>
      Mencabut kunci Ed25519 auditor yang diduga bocor sejak waktu tertentu.
`);
}

async function main() {
    const args = process.argv.slice(2);
    const command = args[0];

    if (!command || command === '--help' || command === '-h') {
        printHelp();
        process.exit(0);
    }

    try {
        if (command === 'keygen') {
            const targetPath = args[1];
            const createdPath = buatBerkasKunci(targetPath);
            console.log(`✅ Kunci induk CSPRNG 256-bit berhasil dibuat!`);
            console.log(`📁 Lokasi berkas (di luar repositori): ${createdPath}`);
            console.log(`🔒 Izin berkas: 0o600 (Hanya pemilik akun sistem yang berhak membaca)`);
            console.log(`💡 Atau ekspor ke lingkungan: $env:TRIPLEEMAT_KEY = "<isi_kunci_hex>"`);
            process.exit(0);
        }

        if (command === 'seal') {
            const filePath = args[1];
            const keyPath = args[2];
            if (!filePath) {
                console.error('❌ Harap tentukan berkas JSON laporan audit.');
                process.exit(2);
            }
            const raw = fs.readFileSync(filePath, 'utf-8');
            const data = JSON.parse(raw);
            const kunci = muatKunci(keyPath);
            const hasil = segelLaporan(data, kunci);

            console.log('✅ Laporan berhasil disegel!');
            console.log(`📄 String Kanonis (T1): ${hasil.kanonisString}`);
            console.log(`🔑 SHA-256 Digest (T1): ${hasil.hashSHA256}`);
            console.log(`🛡️ Segel HMAC-SHA256 (T2): ${hasil.segelHMAC}`);
            process.exit(0);
        }

        if (command === 'verify') {
            const filePath = args[1];
            const segel = args[2];
            const keyPath = args[3];
            if (!filePath || !segel) {
                console.error('❌ Harap tentukan berkas JSON dan segel HMAC.');
                process.exit(2);
            }
            const raw = fs.readFileSync(filePath, 'utf-8');
            const data = JSON.parse(raw);
            const kunci = muatKunci(keyPath);
            const hasil = verifikasiLaporan(data, segel, kunci);

            if (hasil.valid) {
                console.log('✅ STATUS: VALID. Laporan otentik dan integritas data terjamin.');
                console.log(`🔑 SHA-256 Digest: ${hasil.hashSHA256}`);
                process.exit(0);
            } else {
                console.error(`❌ STATUS: TIDAK VALID! Alasan: ${hasil.alasan}`);
                process.exit(1);
            }
        }

        if (command === 'sign-keygen') {
            const targetPath = args[1];
            const res = buatPasanganEd25519(targetPath);
            console.log('✅ Pasangan kunci Ed25519 berhasil dibuat!');
            console.log(`🔒 Kunci privat (di luar repositori, 0o600): ${res.lokasiPrivat}`);
            console.log(`🔑 Kunci publik (64 hex): ${res.publikHex}`);
            process.exit(0);
        }

        if (command === 'sign') {
            const filePath = args[1];
            const keyPath = args[2];
            if (!filePath) {
                console.error('❌ Harap tentukan berkas JSON laporan audit.');
                process.exit(2);
            }
            const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            const kunciPrivat = muatKunciPrivatEd25519(keyPath);
            const hasil = tandatanganiLaporan(data, kunciPrivat);
            console.log('✅ Laporan berhasil ditandatangani (Ed25519)!');
            console.log(`🔑 Kunci Publik : ${hasil.publikHex}`);
            console.log(`🔑 SHA-256 (T1) : ${hasil.hashSHA256}`);
            console.log(`✍️ Tanda Tangan : ${hasil.tandaTanganHex}`);
            process.exit(0);
        }

        if (command === 'verify-sig') {
            const filePath = args[1];
            const ttdHex = args[2];
            const publikHex = args[3];
            if (!filePath || !ttdHex || !publikHex) {
                console.error('❌ Harap tentukan <file-laporan.json> <tanda-tangan-hex> <publik-hex>.');
                process.exit(2);
            }
            const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            const hasil = verifikasiTandaTanganLaporan(data, ttdHex, publikHex);
            if (hasil.valid) {
                console.log('✅ STATUS: SAH. Tanda tangan Ed25519 cocok dengan kunci publik auditor.');
                console.log(`🔑 SHA-256 (T1): ${hasil.hashSHA256}`);
                process.exit(0);
            } else {
                console.error(`❌ STATUS: DITOLAK! Alasan: ${hasil.alasan}`);
                process.exit(1);
            }
        }

        if (command === 'server-keygen') {
            const targetPath = args[1];
            const res = buatPasanganX25519(targetPath);
            console.log('✅ Pasangan kunci X25519 server berhasil dibuat!');
            console.log(`🔒 Kunci privat (di luar repositori, 0o600): ${res.lokasiPrivat}`);
            console.log(`🔑 Kunci publik server (64 hex): ${res.publikHex}`);
            process.exit(0);
        }

        if (command === 'kirim') {
            const [, filePath, targetId, auditorId, publikServerHex, keyAuditorPath] = args;
            if (!filePath || !targetId || !auditorId || !publikServerHex) {
                console.error('❌ Gunakan: kirim <file-laporan.json> <target-id> <auditor-id> <publik-server-hex> [kunci-auditor]');
                process.exit(2);
            }
            const laporan = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            const kunciPrivatAuditorEd25519 = muatKunciPrivatEd25519(keyAuditorPath);
            const res = kirimLaporanAudit({
                targetId,
                auditorId,
                laporan,
                kunciPrivatAuditorEd25519,
                publikServerX25519Hex: publikServerHex,
            });
            console.log(res.paketBase64);
            process.exit(0);
        }

        if (command === 'terima') {
            const [, paketPath, targetId, auditorId, publikAuditorHex, keyServerPath] = args;
            if (!paketPath || !targetId || !auditorId || !publikAuditorHex) {
                console.error('❌ Gunakan: terima <file-paket.b64> <target-id> <auditor-id> <publik-auditor-hex> [kunci-server]');
                process.exit(2);
            }
            const paketBase64 = fs.readFileSync(paketPath, 'utf-8').trim();
            const kunciPrivatServerX25519 = muatKunciPrivatX25519(keyServerPath);
            const res = terimaLaporanAudit({
                targetId,
                paketBase64,
                kunciPrivatServerX25519,
                registriPublikAuditor: { [auditorId]: publikAuditorHex },
            });
            console.log(`✅ DITERIMA: laporan ${res.targetId} dari ${res.auditorId} terverifikasi.`);
            console.log(`🔑 SHA-256 (T1): ${res.hashSHA256}`);
            process.exit(0);
        }

        if (command === 'rotasi') {
            const [, regPath, auditorId, publikHex] = args;
            if (!regPath || !auditorId || !publikHex) {
                console.error('❌ Gunakan: rotasi <file-registri.json> <auditor-id> <publik-baru-hex>');
                process.exit(2);
            }
            const reg = muatRegistri(regPath);
            const { registri: regBaru, kidBaru } = rotasiKunci(reg, auditorId, publikHex);
            simpanRegistri(regPath, regBaru);
            console.log(`✅ ${auditorId}: kid=${kidBaru} aktif (kunci lama berstatus nonaktif).`);
            process.exit(0);
        }

        if (command === 'cabut') {
            const [, regPath, auditorId, kidStr, sejakISO] = args;
            const kid = Number(kidStr);
            if (!regPath || !auditorId || !Number.isInteger(kid) || !sejakISO) {
                console.error('❌ Gunakan: cabut <file-registri.json> <auditor-id> <kid> <sejak-iso>');
                process.exit(2);
            }
            const reg = muatRegistri(regPath);
            const regBaru = cabutKunci(reg, auditorId, kid, sejakISO);
            simpanRegistri(regPath, regBaru);
            console.log(`⚠️ ${auditorId}: kid=${kid} dicabut sejak ${sejakISO}.`);
            process.exit(0);
        }

        console.error(`Perintah tidak dikenal: ${command}`);
        printHelp();
        process.exit(2);
    } catch (err: unknown) {
        const error = err as Error;
        console.error(`❌ Gagal: ${error.message}`);
        process.exit(2);
    }
}

main();
