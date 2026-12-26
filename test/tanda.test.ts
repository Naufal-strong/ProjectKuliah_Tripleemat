import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
    buatPasanganEd25519,
    muatKunciPrivatEd25519,
    tandatanganiLaporan,
    verifikasiTandaTanganLaporan,
    KunciTidakValid,
} from '../src/lib/crypto';

const laporanContoh = {
    targetId: 'scan-2026-001',
    targetUrl: 'https://siak.kampus.ac.id',
    overallScore: 85,
    grade: 'B',
    temuan: [
        { id: 'VULN-01', severity: 'high', title: 'CSP Header Missing' },
    ],
};

describe('🔐 Checkpoint 1 (Minggu 9): Tanda Tangan Digital Ed25519', () => {
    it('T1 (Positif): Laporan sah ditandatangani auditor dan diverifikasi server hanya dengan kunci publik', () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripleemat-ed25519-'));
        const privPath = path.join(tmpDir, 'auditor.key');

        try {
            const { publikHex } = buatPasanganEd25519(privPath);
            const privKey = muatKunciPrivatEd25519(privPath);

            const hasilTtd = tandatanganiLaporan(laporanContoh, privKey);
            assert.equal(hasilTtd.tandaTanganHex.length, 128);
            assert.equal(hasilTtd.publikHex, publikHex);

            // Verifikasi di sisi server tanpa menyentuh kunci privat
            const verif = verifikasiTandaTanganLaporan(laporanContoh, hasilTtd.tandaTanganHex, publikHex);
            assert.equal(verif.valid, true);
            assert.equal(verif.hashSHA256, hasilTtd.hashSHA256);
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it('T2 (Negatif): Menolak verifikasi jika isi laporan diubah (tamper data)', () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripleemat-ed25519-'));
        const privPath = path.join(tmpDir, 'auditor.key');

        try {
            const { publikHex } = buatPasanganEd25519(privPath);
            const privKey = muatKunciPrivatEd25519(privPath);
            const { tandaTanganHex } = tandatanganiLaporan(laporanContoh, privKey);

            const laporanDimanipulasi = { ...laporanContoh, overallScore: 100 };
            const verif = verifikasiTandaTanganLaporan(laporanDimanipulasi, tandaTanganHex, publikHex);
            assert.equal(verif.valid, false);
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it('T3 (Negatif): Menolak verifikasi jika diverifikasi dengan kunci publik auditor lain', () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripleemat-ed25519-'));
        const privA = path.join(tmpDir, 'auditor-a.key');
        const privB = path.join(tmpDir, 'auditor-b.key');

        try {
            buatPasanganEd25519(privA);
            const { publikHex: publikB } = buatPasanganEd25519(privB);

            const privKeyA = muatKunciPrivatEd25519(privA);
            const { tandaTanganHex } = tandatanganiLaporan(laporanContoh, privKeyA);

            const verif = verifikasiTandaTanganLaporan(laporanContoh, tandaTanganHex, publikB);
            assert.equal(verif.valid, false);
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it('T4 (Negatif / Fail-Closed): Menolak tanda tangan palsu atau format hex cacat tanpa crash', () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripleemat-ed25519-'));
        const privPath = path.join(tmpDir, 'auditor.key');

        try {
            const { publikHex } = buatPasanganEd25519(privPath);
            const privKey = muatKunciPrivatEd25519(privPath);
            const { tandaTanganHex } = tandatanganiLaporan(laporanContoh, privKey);

            // Ubah 1 karakter hex pada tanda tangan
            const awal = tandaTanganHex.startsWith('a') ? 'b' : 'a';
            const ttdPalsu = awal + tandaTanganHex.slice(1);
            assert.equal(verifikasiTandaTanganLaporan(laporanContoh, ttdPalsu, publikHex).valid, false);

            // Format cacat
            assert.equal(verifikasiTandaTanganLaporan(laporanContoh, 'bukan-hex', publikHex).valid, false);
            assert.equal(verifikasiTandaTanganLaporan(laporanContoh, tandaTanganHex, 'pendek').valid, false);
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it('T5 (Negatif / Fail-Closed): Flag "wx" mencegah penimpaan berkas kunci privat Ed25519 yang sudah ada', () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripleemat-ed25519-'));
        const privPath = path.join(tmpDir, 'auditor.key');

        try {
            buatPasanganEd25519(privPath);
            assert.throws(() => buatPasanganEd25519(privPath), KunciTidakValid);
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });
});
