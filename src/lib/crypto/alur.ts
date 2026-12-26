import { KeyObject } from 'node:crypto';
import { validasiStrukturLaporan } from './kanonis';
import { tandatanganiLaporan, verifikasiTandaTanganLaporan } from './tanda';
import { bukaHibrida, bungkusHibrida } from './hibrida';
import { cariKunci, RegistriKunci, RegistriTidakValid } from './registri';

/**
 * Alur Utama Terintegrasi Tripleemat v0.3 (Checkpoint 2 / Minggu 10)
 *
 * Menggabungkan dalam satu alur pengiriman -> penerimaan laporan audit:
 * 1. T1: Validasi allowlist & kanonisasi JSON deterministik
 * 2. Checkpoint 1: Tanda tangan digital Ed25519 (asal & nirsangkal auditor)
 * 3. Checkpoint 2: Enkripsi hibrida X25519 + HKDF-SHA256 + AES-256-GCM dengan AAD terikat targetId
 */

export class KirimanDitolak extends Error {
    constructor(pesan: string) {
        super(pesan);
        this.name = 'KirimanDitolak';
    }
}

export interface ParameterKirimLaporan {
    targetId: string;
    auditorId: string;
    kid?: number;
    serverId?: string;
    laporan: unknown;
    kunciPrivatAuditorEd25519: KeyObject;
    publikServerX25519Hex: string;
}

export interface HasilKirimLaporan {
    paketBase64: string;
    hashSHA256: string;
    ukuranPaketByte: number;
}

export interface ParameterTerimaLaporan {
    targetId: string;
    serverId?: string;
    paketBase64: string;
    kunciPrivatServerX25519: KeyObject;
    /** Peta auditorId -> kunci publik Ed25519 (64 hex) untuk kompatibilitas Checkpoint 2 */
    registriPublikAuditor?: Record<string, string>;
    /** Registri kunci berversi (Checkpoint 3 / Minggu 11) */
    registri?: RegistriKunci;
    /** Jam server opsional (default: waktu saat ini) untuk pengujian deterministik */
    waktuServerISO?: string;
}

export interface HasilTerimaLaporan {
    status: 'DITERIMA';
    targetId: string;
    auditorId: string;
    kid: number;
    diterimaPada: string;
    hashSHA256: string;
    laporan: Record<string, unknown>;
}

export interface ArsipLaporan {
    id: string;
    auditorId: string;
    kid: number;
    diterimaPada: string;
    laporan: unknown;
    ttd: string;
}

export interface HasilAuditArsip {
    id: string;
    auditorId: string;
    kid: number;
    status: 'SAH' | 'RUSAK' | 'MENCURIGAKAN' | 'TIDAK DIKENAL';
    keterangan: string;
}

function buatAAD(targetId: string, serverId: string): Buffer {
    return Buffer.from(`tripleemat-v0.3|${targetId}|${serverId}`, 'utf-8');
}

/**
 * Sisi Auditor: validasi + kanonisasi (T1) -> tanda tangan Ed25519 -> bungkus hibrida ke server.
 */
export function kirimLaporanAudit(params: ParameterKirimLaporan): HasilKirimLaporan {
    const serverId = params.serverId ?? 'server-utama';
    if (!params.targetId?.trim() || !params.auditorId?.trim()) {
        throw new KirimanDitolak('targetId dan auditorId wajib diisi.');
    }

    const laporanValid = validasiStrukturLaporan(params.laporan);
    const hasilTtd = tandatanganiLaporan(laporanValid, params.kunciPrivatAuditorEd25519);

    const muatan = JSON.stringify({
        versi: 'v0.3',
        targetId: params.targetId,
        auditorId: params.auditorId,
        kid: params.kid ?? 1,
        laporan: laporanValid,
        ttd: hasilTtd.tandaTanganHex,
    });

    const paketBuf = bungkusHibrida(
        params.publikServerX25519Hex,
        Buffer.from(muatan, 'utf-8'),
        buatAAD(params.targetId, serverId)
    );

    return {
        paketBase64: paketBuf.toString('base64'),
        hashSHA256: hasilTtd.hashSHA256,
        ukuranPaketByte: paketBuf.length,
    };
}

/**
 * Sisi Server: buka amplop hibrida -> validasi isi -> verifikasi tanda tangan Ed25519 dari registri.
 */
export function terimaLaporanAudit(params: ParameterTerimaLaporan): HasilTerimaLaporan {
    const serverId = params.serverId ?? 'server-utama';
    if (typeof params.paketBase64 !== 'string' || !params.paketBase64.trim()) {
        throw new KirimanDitolak('Paket Base64 kosong atau tidak valid.');
    }

    let paketBuf: Buffer;
    try {
        paketBuf = Buffer.from(params.paketBase64.trim(), 'base64');
    } catch {
        throw new KirimanDitolak('Paket bukan format Base64 yang sah.');
    }

    // 1. Buka amplop hibrida (AEAD AES-256-GCM + AAD)
    let plaintextBuf: Buffer;
    try {
        plaintextBuf = bukaHibrida(
            params.kunciPrivatServerX25519,
            paketBuf,
            buatAAD(params.targetId, serverId)
        );
    } catch {
        throw new KirimanDitolak('Paket tidak dapat dibuka (diubah, kunci server salah, atau bukan untuk target ini).');
    }

    // 2. Validasi isi setelah didekripsi (dekripsi berhasil belum berarti isi tepercaya)
    let isi: {
        versi?: unknown;
        targetId?: unknown;
        auditorId?: unknown;
        kid?: unknown;
        laporan?: unknown;
        ttd?: unknown;
    };
    try {
        isi = JSON.parse(plaintextBuf.toString('utf-8'));
    } catch {
        throw new KirimanDitolak('Isi paket setelah dekripsi bukan JSON yang sah.');
    }

    if (
        !isi ||
        typeof isi !== 'object' ||
        isi.versi !== 'v0.3' ||
        isi.targetId !== params.targetId ||
        typeof isi.auditorId !== 'string' ||
        typeof isi.ttd !== 'string'
    ) {
        throw new KirimanDitolak('Struktur muatan paket tidak sesuai atau targetId tidak cocok.');
    }

    const kid = typeof isi.kid === 'number' && Number.isInteger(isi.kid) && isi.kid > 0 ? isi.kid : 1;

    try {
        validasiStrukturLaporan(isi.laporan);
    } catch (err) {
        throw new KirimanDitolak(`Isi laporan tidak valid: ${(err as Error).message}`);
    }

    // 3. Ambil kunci publik & periksa status siklus hidup kunci (Checkpoint 3)
    let publikAuditorHex: string | undefined;
    if (params.registri) {
        let entri;
        try {
            entri = cariKunci(params.registri, isi.auditorId, kid);
        } catch (err) {
            throw new KirimanDitolak(
                err instanceof RegistriTidakValid ? err.message : 'Kunci auditor tidak ditemukan.'
            );
        }
        if (entri.status !== 'aktif') {
            throw new KirimanDitolak(`Kunci ${isi.auditorId} kid=${kid} berstatus ${entri.status}.`);
        }
        publikAuditorHex = entri.publik;
    } else if (params.registriPublikAuditor) {
        publikAuditorHex = params.registriPublikAuditor[isi.auditorId];
    }

    if (!publikAuditorHex) {
        throw new KirimanDitolak(`Auditor "${isi.auditorId}" tidak terdaftar pada registri kunci publik.`);
    }

    const verif = verifikasiTandaTanganLaporan(isi.laporan, isi.ttd, publikAuditorHex);
    if (!verif.valid) {
        throw new KirimanDitolak(`Tanda tangan auditor ditolak: ${verif.alasan}`);
    }

    return {
        status: 'DITERIMA',
        targetId: params.targetId,
        auditorId: isi.auditorId,
        kid,
        diterimaPada: params.waktuServerISO ?? new Date().toISOString(),
        hashSHA256: verif.hashSHA256!,
        laporan: isi.laporan as Record<string, unknown>,
    };
}

/**
 * Mengaudit arsip laporan tersimpan terhadap registri kunci berversi (Checkpoint 3 / Minggu 11).
 * Menggunakan jam penerimaan server (`diterimaPada`) agar manipulasi jam pengirim tetap terdeteksi.
 */
export function auditArsip(arsip: ArsipLaporan[], registri: RegistriKunci): HasilAuditArsip[] {
    return arsip.map((item) => {
        let entri;
        try {
            entri = cariKunci(registri, item.auditorId, item.kid);
        } catch (err) {
            return {
                id: item.id,
                auditorId: item.auditorId,
                kid: item.kid,
                status: 'TIDAK DIKENAL',
                keterangan: err instanceof RegistriTidakValid ? err.message : 'Kunci tidak dikenal',
            };
        }

        const verif = verifikasiTandaTanganLaporan(item.laporan, item.ttd, entri.publik);
        if (!verif.valid) {
            return {
                id: item.id,
                auditorId: item.auditorId,
                kid: item.kid,
                status: 'RUSAK',
                keterangan: verif.alasan ?? 'Tanda tangan tidak sah',
            };
        }

        if (entri.status === 'dicabut' && entri.sejak) {
            const tTerima = Date.parse(item.diterimaPada);
            const tSejak = Date.parse(entri.sejak);
            if (!Number.isNaN(tTerima) && !Number.isNaN(tSejak) && tTerima >= tSejak) {
                return {
                    id: item.id,
                    auditorId: item.auditorId,
                    kid: item.kid,
                    status: 'MENCURIGAKAN',
                    keterangan: `Diterima (${item.diterimaPada}) setelah kid=${item.kid} dicabut (${entri.sejak})`,
                };
            }
        }

        return {
            id: item.id,
            auditorId: item.auditorId,
            kid: item.kid,
            status: 'SAH',
            keterangan: `Terverifikasi dengan kid=${item.kid} (${entri.status})`,
        };
    });
}
