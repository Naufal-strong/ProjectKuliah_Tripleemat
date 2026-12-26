import fs from 'node:fs';
import { muatPublikEd25519DariHex } from './tanda';

/**
 * Registri Kunci Publik Berversi (Checkpoint 3 / Minggu 11)
 *
 * Mengacu pada NIST SP 800-57:
 * - aktif    (Active): dipakai untuk verifikasi kiriman baru dan audit arsip
 * - nonaktif (Deactivated): ditolak untuk kiriman baru, tetap SAH untuk audit arsip lama
 * - dicabut  (Compromised): ditolak untuk kiriman baru, kiriman >= sejak ditandai MENCURIGAKAN
 */

export type StatusKunci = 'aktif' | 'nonaktif' | 'dicabut';

export interface EntriKunci {
    kid: number;
    status: StatusKunci;
    publik: string;
    sejak?: string;
}

export type RegistriKunci = Record<string, EntriKunci[]>;

export class RegistriTidakValid extends Error {
    constructor(pesan: string) {
        super(pesan);
        this.name = 'RegistriTidakValid';
    }
}

/**
 * Mendaftarkan kunci baru atau merotasi kunci auditor.
 * Kunci aktif sebelumnya diubah menjadi 'nonaktif' (tidak pernah ditimpa).
 */
export function rotasiKunci(
    registri: RegistriKunci,
    auditorId: string,
    publikHex: string
): { registri: RegistriKunci; kidBaru: number } {
    if (!auditorId || !auditorId.trim()) {
        throw new RegistriTidakValid('auditorId wajib diisi.');
    }
    // Validasi format 64 hex Ed25519
    muatPublikEd25519DariHex(publikHex);

    const daftarLama = registri[auditorId] ?? [];
    const maxKid = daftarLama.reduce((maks, e) => (e.kid > maks ? e.kid : maks), 0);
    const kidBaru = maxKid + 1;

    const daftarBaru: EntriKunci[] = daftarLama.map((e) =>
        e.status === 'aktif' ? { ...e, status: 'nonaktif' } : { ...e }
    );
    daftarBaru.push({
        kid: kidBaru,
        status: 'aktif',
        publik: publikHex.toLowerCase(),
    });

    return {
        registri: { ...registri, [auditorId]: daftarBaru },
        kidBaru,
    };
}

/**
 * Mencabut kunci yang diduga bocor beserta waktu dugaan kompromi (sejak).
 */
export function cabutKunci(
    registri: RegistriKunci,
    auditorId: string,
    kid: number,
    sejakISO: string
): RegistriKunci {
    const daftar = registri[auditorId];
    if (!daftar) {
        throw new RegistriTidakValid(`Auditor "${auditorId}" tidak ditemukan di registri.`);
    }
    if (Number.isNaN(Date.parse(sejakISO))) {
        throw new RegistriTidakValid('Format waktu "sejak" harus ISO-8601 yang valid.');
    }

    let ketemu = false;
    const daftarBaru = daftar.map((e) => {
        if (e.kid === kid) {
            ketemu = true;
            return { ...e, status: 'dicabut' as const, sejak: sejakISO };
        }
        return { ...e };
    });

    if (!ketemu) {
        throw new RegistriTidakValid(`Kunci kid=${kid} untuk "${auditorId}" tidak ditemukan.`);
    }

    return { ...registri, [auditorId]: daftarBaru };
}

/**
 * Mengambil entri kunci berdasarkan auditorId dan kid (fail-closed jika tidak ada).
 */
export function cariKunci(registri: RegistriKunci, auditorId: string, kid: number): EntriKunci {
    const daftar = registri[auditorId];
    if (!daftar) {
        throw new RegistriTidakValid(`Auditor "${auditorId}" tidak terdaftar pada registri.`);
    }
    const entri = daftar.find((e) => e.kid === kid);
    if (!entri) {
        throw new RegistriTidakValid(`Kunci kid=${kid} untuk "${auditorId}" tidak dikenal.`);
    }
    return entri;
}

export function muatRegistri(filePath: string): RegistriKunci {
    if (!fs.existsSync(filePath)) {
        return {};
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as RegistriKunci;
}

export function simpanRegistri(filePath: string, registri: RegistriKunci): void {
    fs.writeFileSync(filePath, JSON.stringify(registri, null, 2), 'utf-8');
}
