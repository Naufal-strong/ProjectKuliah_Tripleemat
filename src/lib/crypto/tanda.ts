import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    createPrivateKey,
    createPublicKey,
    generateKeyPairSync,
    KeyObject,
    sign,
    verify,
} from 'node:crypto';
import { calculateSHA256 } from './integrity';
import { kanonisasiJSON, MasukanKriptoTidakValid, validasiStrukturLaporan } from './kanonis';
import { KunciTidakValid } from './kunci';

/**
 * Modul Tanda Tangan Digital Ed25519 (Checkpoint 1 / Minggu 9)
 *
 * Standar:
 * - RFC 8032 / FIPS 186-5: Ed25519 (kunci publik 32 byte, tanda tangan 64 byte, deterministik).
 * - Tanda tangan selalu dihitung di atas bentuk kanonis T1 (bukan raw JSON).
 * - Kunci privat disimpan di luar repositori (mode 0o600, flag 'wx').
 */

export const PANJANG_PUBLIK_ED25519_HEX = 64; // 32 byte
export const PANJANG_TTD_ED25519_HEX = 128; // 64 byte
export const NAMA_ENV_KUNCI_TTD = 'TRIPLEEMAT_SIGN_KEY';

// Awalan ASN.1 DER SubjectPublicKeyInfo untuk Ed25519 (RFC 8410)
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

export interface HasilTandaTangan {
    kanonisString: string;
    hashSHA256: string;
    tandaTanganHex: string;
    publikHex: string;
}

export interface HasilVerifikasiTandaTangan {
    valid: boolean;
    alasan?: string;
    hashSHA256?: string;
}

export function getLokasiDefaultKunciPrivatEd25519(): string {
    return path.join(os.homedir(), '.tripleemat', 'auditor-ed25519.key');
}

/**
 * Mengekstrak 32-byte raw public key dalam hex (64 karakter) dari pasangan kunci Ed25519.
 */
export function dapatkanPublikEd25519(kunci: KeyObject): string {
    const pubKey = kunci.type === 'private' ? createPublicKey(kunci) : kunci;
    const spki = pubKey.export({ type: 'spki', format: 'der' });
    return Buffer.from(spki).subarray(ED25519_SPKI_PREFIX.length).toString('hex');
}

/**
 * Membangun KeyObject publik Ed25519 dari string hex 64 karakter.
 */
export function muatPublikEd25519DariHex(publikHex: string): KeyObject {
    if (typeof publikHex !== 'string' || !/^[0-9a-fA-F]{64}$/.test(publikHex)) {
        throw new KunciTidakValid('Format kunci publik Ed25519 tidak sah (wajib 64 karakter hex).');
    }
    const der = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publikHex, 'hex')]);
    return createPublicKey({ key: der, format: 'der', type: 'spki' });
}

/**
 * Membangkitkan pasangan kunci Ed25519 baru dan menyimpan kunci privat (PEM PKCS#8)
 * di luar repositori dengan flag 'wx' (O_EXCL) dan izin 0o600.
 */
export function buatPasanganEd25519(lokasiPrivatPath?: string): {
    lokasiPrivat: string;
    publikHex: string;
} {
    const targetPath = lokasiPrivatPath || getLokasiDefaultKunciPrivatEd25519();
    const folder = path.dirname(targetPath);

    if (!fs.existsSync(folder)) {
        fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    }

    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const pemPrivat = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;

    try {
        fs.writeFileSync(targetPath, pemPrivat, { encoding: 'utf-8', flag: 'wx', mode: 0o600 });
    } catch (err: unknown) {
        const error = err as { code?: string };
        if (error.code === 'EEXIST') {
            throw new KunciTidakValid(`Berkas kunci privat sudah ada di ${targetPath}. Tidak boleh menimpa kunci lama.`);
        }
        throw err;
    }

    return {
        lokasiPrivat: targetPath,
        publikHex: dapatkanPublikEd25519(publicKey),
    };
}

/**
 * Memuat kunci privat Ed25519 dari berkas atau environment variable (fail-closed).
 */
export function muatKunciPrivatEd25519(lokasiPrivatPath?: string): KeyObject {
    let pemRaw: string;

    if (!lokasiPrivatPath) {
        const envVal = process.env[NAMA_ENV_KUNCI_TTD];
        if (envVal) {
            pemRaw = envVal.trim();
        } else {
            const defaultPath = getLokasiDefaultKunciPrivatEd25519();
            if (fs.existsSync(defaultPath)) {
                return muatKunciPrivatEd25519(defaultPath);
            }
            throw new KunciTidakValid(
                `Kunci privat Ed25519 tidak ditemukan di ${defaultPath} maupun env ${NAMA_ENV_KUNCI_TTD}.`
            );
        }
    } else {
        if (!fs.existsSync(lokasiPrivatPath)) {
            throw new KunciTidakValid(`Berkas kunci privat tidak ditemukan di ${lokasiPrivatPath}.`);
        }
        pemRaw = fs.readFileSync(lokasiPrivatPath, 'utf-8').trim();
    }

    try {
        const keyObj = createPrivateKey({ key: pemRaw, format: 'pem', type: 'pkcs8' });
        if (keyObj.asymmetricKeyType !== 'ed25519') {
            throw new KunciTidakValid('Kunci privat yang dimuat bukan berjenis Ed25519.');
        }
        return keyObj;
    } catch (err) {
        if (err instanceof KunciTidakValid) throw err;
        throw new KunciTidakValid('Berkas kunci privat Ed25519 korup atau format PEM tidak sah.');
    }
}

/**
 * Menandatangani laporan audit di sisi auditor setelah kanonisasi T1.
 */
export function tandatanganiLaporan(laporan: unknown, kunciPrivat: KeyObject): HasilTandaTangan {
    const laporanValid = validasiStrukturLaporan(laporan);
    const kanonisBuffer = kanonisasiJSON(laporanValid);
    const hashSHA256 = calculateSHA256(kanonisBuffer);
    const tandaTanganHex = sign(null, kanonisBuffer, kunciPrivat).toString('hex');

    return {
        kanonisString: kanonisBuffer.toString('utf-8'),
        hashSHA256,
        tandaTanganHex,
        publikHex: dapatkanPublikEd25519(kunciPrivat),
    };
}

/**
 * Memverifikasi tanda tangan Ed25519 di sisi server/pemeriksa hanya bermodal kunci publik.
 * Gagal tertutup (fail-closed): seluruh masukan cacat atau signature salah -> valid: false.
 */
export function verifikasiTandaTanganLaporan(
    laporan: unknown,
    tandaTanganHex: string,
    publikHex: string
): HasilVerifikasiTandaTangan {
    if (typeof tandaTanganHex !== 'string' || !/^[0-9a-fA-F]{128}$/.test(tandaTanganHex)) {
        return {
            valid: false,
            alasan: 'Format tanda tangan Ed25519 tidak sah (wajib 128 karakter hex).',
        };
    }

    let pubKey: KeyObject;
    try {
        pubKey = muatPublikEd25519DariHex(publikHex);
    } catch (err) {
        return {
            valid: false,
            alasan: err instanceof KunciTidakValid ? err.message : 'Kunci publik Ed25519 tidak sah.',
        };
    }

    let kanonisBuffer: Buffer;
    try {
        const laporanValid = validasiStrukturLaporan(laporan);
        kanonisBuffer = kanonisasiJSON(laporanValid);
    } catch (err) {
        return {
            valid: false,
            alasan: err instanceof MasukanKriptoTidakValid ? err.message : 'Struktur data laporan cacat.',
        };
    }

    try {
        const sigBuf = Buffer.from(tandaTanganHex, 'hex');
        const sah = verify(null, kanonisBuffer, pubKey, sigBuf);
        if (!sah) {
            return {
                valid: false,
                alasan: 'Tanda tangan Ed25519 tidak sah: isi laporan berubah atau kunci publik berbeda.',
            };
        }
        return {
            valid: true,
            hashSHA256: calculateSHA256(kanonisBuffer),
        };
    } catch {
        return {
            valid: false,
            alasan: 'Gagal memverifikasi tanda tangan Ed25519.',
        };
    }
}
