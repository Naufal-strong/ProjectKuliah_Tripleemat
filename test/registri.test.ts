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
    tandatanganiLaporan,
    kirimLaporanAudit,
    terimaLaporanAudit,
    rotasiKunci,
    cabutKunci,
    auditArsip,
    KirimanDitolak,
    RegistriKunci,
} from '../src/lib/crypto';

const laporan1 = {
    targetUrl: 'https://siak.kampus.ac.id',
    overallScore: 85,
    grade: 'B',
};

const laporan2 = {
    targetUrl: 'https://pmb.kampus.ac.id',
    overallScore: 92,
    grade: 'A',
};

function siapkanLingkungan() {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripleemat-reg-'));
    const srvPath = path.join(tmpDir, 'server.key');
    const aud1Path = path.join(tmpDir, 'aud-k1.key');
    const aud2Path = path.join(tmpDir, 'aud-k2.key');

    const { publikHex: pubSrv } = buatPasanganX25519(srvPath);
    const { publikHex: pub1 } = buatPasanganEd25519(aud1Path);
    const { publikHex: pub2 } = buatPasanganEd25519(aud2Path);

    let registri: RegistriKunci = {};
    const r1 = rotasiKunci(registri, 'auditor-01', pub1);
    registri = r1.registri;

    return {
        tmpDir,
        pubSrv,
        srvPriv: muatKunciPrivatX25519(srvPath),
        k1Priv: muatKunciPrivatEd25519(aud1Path),
        pub1,
        k2Priv: muatKunciPrivatEd25519(aud2Path),
        pub2,
        registri,
    };
}

describe('🔐 Checkpoint 3 (Minggu 11): Siklus Hidup Kunci, Rotasi, Pencabutan, & Audit Arsip', () => {
    it('E1 (Positif): Setelah rotasi kunci, paket baru memakai kid=2 diterima server', () => {
        const ctx = siapkanLingkungan();
        try {
            const { registri, kidBaru } = rotasiKunci(ctx.registri, 'auditor-01', ctx.pub2);
            assert.equal(kidBaru, 2);

            const { paketBase64 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                kid: kidBaru,
                laporan: laporan2,
                kunciPrivatAuditorEd25519: ctx.k2Priv,
                publikServerX25519Hex: ctx.pubSrv,
            });

            const res = terimaLaporanAudit({
                targetId: 'scan-2026-001',
                paketBase64,
                kunciPrivatServerX25519: ctx.srvPriv,
                registri,
            });
            assert.equal(res.status, 'DITERIMA');
            assert.equal(res.kid, 2);
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('E2 (Negatif): Paket baru memakai kunci lama yang berstatus nonaktif (kid=1) ditolak', () => {
        const ctx = siapkanLingkungan();
        try {
            const { registri } = rotasiKunci(ctx.registri, 'auditor-01', ctx.pub2);

            const { paketBase64 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                kid: 1,
                laporan: laporan1,
                kunciPrivatAuditorEd25519: ctx.k1Priv,
                publikServerX25519Hex: ctx.pubSrv,
            });

            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64,
                        kunciPrivatServerX25519: ctx.srvPriv,
                        registri,
                    }),
                KirimanDitolak
            );
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('E3 (Positif): Arsip lama yang memakai kid=1 (nonaktif) tetap berstatus SAH saat diaudit', () => {
        const ctx = siapkanLingkungan();
        try {
            const ttd1 = tandatanganiLaporan(laporan1, ctx.k1Priv).tandaTanganHex;
            const { registri } = rotasiKunci(ctx.registri, 'auditor-01', ctx.pub2);

            const hasil = auditArsip(
                [
                    {
                        id: 'arsip-01',
                        auditorId: 'auditor-01',
                        kid: 1,
                        diterimaPada: '2026-12-01T08:00:00Z',
                        laporan: laporan1,
                        ttd: ttd1,
                    },
                ],
                registri
            );

            assert.equal(hasil[0].status, 'SAH');
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('E4 (Negatif): Kunci dicabut -> paket baru ditolak & arsip sejak waktu bocor ditandai MENCURIGAKAN', () => {
        const ctx = siapkanLingkungan();
        try {
            const ttdSebelum = tandatanganiLaporan(laporan1, ctx.k1Priv).tandaTanganHex;
            const ttdSesudah = tandatanganiLaporan(laporan2, ctx.k1Priv).tandaTanganHex;

            const regDicabut = cabutKunci(ctx.registri, 'auditor-01', 1, '2026-12-03T00:00:00Z');

            // Paket baru dengan kid=1 harus ditolak
            const { paketBase64 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                kid: 1,
                laporan: laporan2,
                kunciPrivatAuditorEd25519: ctx.k1Priv,
                publikServerX25519Hex: ctx.pubSrv,
            });
            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64,
                        kunciPrivatServerX25519: ctx.srvPriv,
                        registri: regDicabut,
                    }),
                KirimanDitolak
            );

            // Audit arsip membedakan sebelum vs sejak dicabut
            const hasilAudit = auditArsip(
                [
                    {
                        id: 'arsip-sebelum',
                        auditorId: 'auditor-01',
                        kid: 1,
                        diterimaPada: '2026-12-02T10:00:00Z',
                        laporan: laporan1,
                        ttd: ttdSebelum,
                    },
                    {
                        id: 'arsip-sesudah',
                        auditorId: 'auditor-01',
                        kid: 1,
                        diterimaPada: '2026-12-04T07:05:00Z',
                        laporan: laporan2,
                        ttd: ttdSesudah,
                    },
                ],
                regDicabut
            );

            assert.equal(hasilAudit[0].status, 'SAH');
            assert.equal(hasilAudit[1].status, 'MENCURIGAKAN');
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('E5 (Negatif): Arsip yang dimanipulasi orang dalam terdeteksi RUSAK', () => {
        const ctx = siapkanLingkungan();
        try {
            const ttd = tandatanganiLaporan(laporan1, ctx.k1Priv).tandaTanganHex;
            const hasil = auditArsip(
                [
                    {
                        id: 'arsip-tamper',
                        auditorId: 'auditor-01',
                        kid: 1,
                        diterimaPada: '2026-12-01T08:00:00Z',
                        laporan: { ...laporan1, overallScore: 100, grade: 'A' },
                        ttd,
                    },
                ],
                ctx.registri
            );
            assert.equal(hasil[0].status, 'RUSAK');
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });

    it('E6 (Negatif): kid tidak dikenal ditolak pada penerimaan dan audit arsip (TIDAK DIKENAL)', () => {
        const ctx = siapkanLingkungan();
        try {
            const { paketBase64 } = kirimLaporanAudit({
                targetId: 'scan-2026-001',
                auditorId: 'auditor-01',
                kid: 99,
                laporan: laporan1,
                kunciPrivatAuditorEd25519: ctx.k1Priv,
                publikServerX25519Hex: ctx.pubSrv,
            });
            assert.throws(
                () =>
                    terimaLaporanAudit({
                        targetId: 'scan-2026-001',
                        paketBase64,
                        kunciPrivatServerX25519: ctx.srvPriv,
                        registri: ctx.registri,
                    }),
                KirimanDitolak
            );

            const ttd = tandatanganiLaporan(laporan1, ctx.k1Priv).tandaTanganHex;
            const hasil = auditArsip(
                [
                    {
                        id: 'arsip-asing',
                        auditorId: 'auditor-01',
                        kid: 99,
                        diterimaPada: '2026-12-01T08:00:00Z',
                        laporan: laporan1,
                        ttd,
                    },
                ],
                ctx.registri
            );
            assert.equal(hasil[0].status, 'TIDAK DIKENAL');
        } finally {
            fs.rmSync(ctx.tmpDir, { recursive: true, force: true });
        }
    });
});
