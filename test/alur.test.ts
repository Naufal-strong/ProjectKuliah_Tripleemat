import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
    buatPasanganEd25519,
    muatKunciPrivatEd25519,
    buatPasanganX25519,
    muatKunciPrivatX25519,
    bungkusHibrida,
    kirimLaporanAudit,
    terimaLaporanAudit,
    KirimanDitolak,
} from '../src/lib/crypto';

const laporanValid = {
    targetUrl: 'https://siak.kampus.ac.id',
    overallScore: 88,
    grade: 'B+',
    temuan: [{ id: 'VULN-01', severity: 'high', title: 'Missing CSP' }],
};

function siapkanKunciUji() {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripleemat-alur-'));
    const audPrivPath = path.join(tmpDir, 'auditor-ed.key');
    const srvPrivPath = path.join(tmpDir, 'server-x.key');

    const { publikHex: publikAuditor } = buatPasanganEd25519(audPrivPath);
    const { publikHex: publikServer } = buatPasanganX25519(srvPrivPath);

    return {
        tmpDir,
        kunciAuditor: muatKunciPrivatEd25519(audPrivPath),
        publikAuditor,
        kunciServer: muatKunciPrivatX25519(srvPrivPath),
        publikServer,
    };
}

describe('🔐 Checkpoint 2 (Minggu 10): Alur Utama Hibrida & Terintegrasi', () => {
    it('V1 (Positif): kirimLaporanAudit -> terimaLaporanAudit berhasil membuka & memverifikasi laporan', () => {
        const ctx = siapkanKunciUji();
        try {
            const { paketBase64, hashSHA256 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                laporan: laporanValid,
                kunciPrivatAuditorEd25519: ctx.kunciAuditor,
                publikServerX25519Hex: ctx.publikServer,
            });

            const hasil = terimaLaporanAudit({
                targetId: 'scan-2026-001',
                paketBase64,
                kunciPrivatServerX25519: ctx.kunciServer,
                registriPublikAuditor: { 'auditor-01': ctx.publikAuditor },
            });

            assert.equal(hasil.status, 'DITERIMA');
            assert.equal(hasil.auditorId, 'auditor-01');
            assert.equal(hasil.hashSHA256, hashSHA256);
            assert.deepEqual(hasil.laporan, laporanValid);
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('V2 (Negatif): Mengubah 1 byte pada paket Base64 ditolak AEAD (InvalidTag)', () => {
        const ctx = siapkanKunciUji();
        try {
            const { paketBase64 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                laporan: laporanValid,
                kunciPrivatAuditorEd25519: ctx.kunciAuditor,
                publikServerX25519Hex: ctx.publikServer,
            });

            const raw = Buffer.from(paketBase64, 'base64');
            raw[raw.length - 5] ^= 0xff; // ubah 1 byte pada ciphertext/tag
            const paketRusak = raw.toString('base64');

            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64: paketRusak,
                        kunciPrivatServerX25519: ctx.kunciServer,
                        registriPublikAuditor: { 'auditor-01': ctx.publikAuditor },
                    }),
                KirimanDitolak
            );
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('V3 (Negatif): Paket ditolak jika dibuka dengan kunci privat server lain', () => {
        const ctx = siapkanKunciUji();
        const srvLainPath = path.join(ctx.tmpDir, 'server-lain.key');
        try {
            buatPasanganX25519(srvLainPath);
            const kunciServerLain = muatKunciPrivatX25519(srvLainPath);

            const { paketBase64 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                laporan: laporanValid,
                kunciPrivatAuditorEd25519: ctx.kunciAuditor,
                publikServerX25519Hex: ctx.publikServer,
            });

            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64,
                        kunciPrivatServerX25519: kunciServerLain,
                        registriPublikAuditor: { 'auditor-01': ctx.publikAuditor },
                    }),
                KirimanDitolak
            );
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('V4 (Negatif): Relokasi paket ke targetId berbeda ditolak oleh AAD context-binding', () => {
        const ctx = siapkanKunciUji();
        try {
            const { paketBase64 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                laporan: laporanValid,
                kunciPrivatAuditorEd25519: ctx.kunciAuditor,
                publikServerX25519Hex: ctx.publikServer,
            });

            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-999',
                        paketBase64,
                        kunciPrivatServerX25519: ctx.kunciServer,
                        registriPublikAuditor: { 'auditor-01': ctx.publikAuditor },
                    }),
                KirimanDitolak
            );
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('V5 (Negatif): Penyerang memakai kunci privat Ed25519 palsu lalu membungkus ke kunci publik server ditolak', () => {
        const ctx = siapkanKunciUji();
        const penyerangPath = path.join(ctx.tmpDir, 'penyerang.key');
        try {
            buatPasanganEd25519(penyerangPath);
            const kunciPenyerang = muatKunciPrivatEd25519(penyerangPath);

            const { paketBase64 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                laporan: { ...laporanValid, overallScore: 100, grade: 'A' },
                kunciPrivatAuditorEd25519: kunciPenyerang,
                publikServerX25519Hex: ctx.publikServer,
            });

            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64,
                        kunciPrivatServerX25519: ctx.kunciServer,
                        registriPublikAuditor: { 'auditor-01': ctx.publikAuditor },
                    }),
                KirimanDitolak
            );
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('V6 (Negatif / Batas): epk serba nol atau paket terlalu pendek ditolak fail-closed', () => {
        const ctx = siapkanKunciUji();
        try {
            // epk 32 byte nol + nonce 12 + tag 16
            const paketEpkNol = Buffer.alloc(60, 0).toString('base64');
            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64: paketEpkNol,
                        kunciPrivatServerX25519: ctx.kunciServer,
                        registriPublikAuditor: { 'auditor-01': ctx.publikAuditor },
                    }),
                KirimanDitolak
            );

            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64: Buffer.from('pendek').toString('base64'),
                        kunciPrivatServerX25519: ctx.kunciServer,
                        registriPublikAuditor: { 'auditor-01': ctx.publikAuditor },
                    }),
                KirimanDitolak
            );
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('V7 (Negatif): Isi paket tidak valid (atribut wajib hilang) tetap ditolak walau enkripsi AEAD sah', () => {
        const ctx = siapkanKunciUji();
        try {
            const muatanIlegal = Buffer.from(
                JSON.stringify({
                    versi: 'v0.3',
                    targetId: 'scan-2026-001',
                    auditorId: 'auditor-01',
                    laporan: { bukanLaporan: true },
                    ttd: '0'.repeat(128),
                }),
                'utf-8'
            );
            const aad = Buffer.from('tripleemat-v0.3|scan-2026-001|server-utama', 'utf-8');
            const paket = bungkusHibrida(ctx.publikServer, muatanIlegal, aad).toString('base64');

            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64: paket,
                        kunciPrivatServerX25519: ctx.kunciServer,
                        registriPublikAuditor: { 'auditor-01': ctx.publikAuditor },
                    }),
                KirimanDitolak
            );
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });
});
