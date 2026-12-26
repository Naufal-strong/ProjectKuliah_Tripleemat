import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    createCipheriv,
    createDecipheriv,
    createPrivateKey,
    createPublicKey,
    diffieHellman,
    generateKeyPairSync,
    hkdfSync,
    KeyObject,
    randomBytes,
} from 'node:crypto';
import { KunciTidakValid } from './kunci';

/**
 * Modul Kriptografi Hibrida (Checkpoint 2 / Minggu 10)
 *
 * Pola KEM (mirip HPKE / RFC 9180):
 * - X25519 sementara (pengirim) + X25519 publik statis (server) -> shared secret 32 B
 * - HKDF-SHA256 dengan info = "tripleemat-v0.3-hibrida" || epk || pkServer -> kunci AES-256 (32 B)
 * - AES-256-GCM dengan nonce 12 B acak dan AAD terikat konteks
 *
 * Format paket biner: epk (32 B) || nonce (12 B) || ciphertext (N B) || tag (16 B)
 * Total overhead = 60 byte per paket, tanpa batas ukuran pesan.
 */

export const PANJANG_EPK = 32;
export const PANJANG_NONCE_HIBRIDA = 12;
export const PANJANG_TAG_HIBRIDA = 16;
export const PANJANG_MIN_PAKET = PANJANG_EPK + PANJANG_NONCE_HIBRIDA + PANJANG_TAG_HIBRIDA; // 60 B
export const NAMA_ENV_KUNCI_SERVER = 'TRIPLEEMAT_SERVER_X25519_KEY';

const INFO_HIBRIDA = Buffer.from('tripleemat-v0.3-hibrida', 'utf-8');
// Awalan ASN.1 DER SubjectPublicKeyInfo untuk X25519 (RFC 8410)
const X25519_SPKI_PREFIX = Buffer.from('302a300506032b656e032100', 'hex');

export function getLokasiDefaultKunciPrivatX25519(): string {
    return path.join(os.homedir(), '.tripleemat', 'server-x25519.key');
}

export function dapatkanPublikX25519Bytes(kunci: KeyObject): Buffer {
    const pubKey = kunci.type === 'private' ? createPublicKey(kunci) : kunci;
    const spki = pubKey.export({ type: 'spki', format: 'der' });
    return Buffer.from(spki).subarray(X25519_SPKI_PREFIX.length);
}

export function dapatkanPublikX25519Hex(kunci: KeyObject): string {
    return dapatkanPublikX25519Bytes(kunci).toString('hex');
}

export function muatPublikX25519DariHex(publikHex: string): KeyObject {
    if (typeof publikHex !== 'string' || !/^[0-9a-fA-F]{64}$/.test(publikHex)) {
        throw new KunciTidakValid('Format kunci publik X25519 tidak sah (wajib 64 karakter hex).');
    }
    const rawBytes = Buffer.from(publikHex, 'hex');
    if (rawBytes.every((b) => b === 0)) {
        throw new KunciTidakValid('Kunci publik X25519 bernilai nol ditolak.');
    }
    const der = Buffer.concat([X25519_SPKI_PREFIX, rawBytes]);
    return createPublicKey({ key: der, format: 'der', type: 'spki' });
}

export function buatPasanganX25519(lokasiPrivatPath?: string): {
    lokasiPrivat: string;
    publikHex: string;
} {
    const targetPath = lokasiPrivatPath || getLokasiDefaultKunciPrivatX25519();
    const folder = path.dirname(targetPath);

    if (!fs.existsSync(folder)) {
        fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    }

    const { privateKey, publicKey } = generateKeyPairSync('x25519');
    const pemPrivat = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;

    try {
        fs.writeFileSync(targetPath, pemPrivat, { encoding: 'utf-8', flag: 'wx', mode: 0o600 });
    } catch (err: unknown) {
        const error = err as { code?: string };
        if (error.code === 'EEXIST') {
            throw new KunciTidakValid(`Berkas kunci privat X25519 sudah ada di ${targetPath}.`);
        }
        throw err;
    }

    return {
        lokasiPrivat: targetPath,
        publikHex: dapatkanPublikX25519Hex(publicKey),
    };
}

export function muatKunciPrivatX25519(lokasiPrivatPath?: string): KeyObject {
    let pemRaw: string;

    if (!lokasiPrivatPath) {
        const envVal = process.env[NAMA_ENV_KUNCI_SERVER];
        if (envVal) {
            pemRaw = envVal.trim();
        } else {
            const defaultPath = getLokasiDefaultKunciPrivatX25519();
            if (fs.existsSync(defaultPath)) {
                return muatKunciPrivatX25519(defaultPath);
            }
            throw new KunciTidakValid(
                `Kunci privat X25519 server tidak ditemukan di ${defaultPath} maupun env ${NAMA_ENV_KUNCI_SERVER}.`
            );
        }
    } else {
        if (!fs.existsSync(lokasiPrivatPath)) {
            throw new KunciTidakValid(`Berkas kunci privat X25519 tidak ditemukan di ${lokasiPrivatPath}.`);
        }
        pemRaw = fs.readFileSync(lokasiPrivatPath, 'utf-8').trim();
    }

    try {
        const keyObj = createPrivateKey({ key: pemRaw, format: 'pem', type: 'pkcs8' });
        if (keyObj.asymmetricKeyType !== 'x25519') {
            throw new KunciTidakValid('Kunci privat yang dimuat bukan berjenis X25519.');
        }
        return keyObj;
    } catch (err) {
        if (err instanceof KunciTidakValid) throw err;
        throw new KunciTidakValid('Berkas kunci privat X25519 korup atau format PEM tidak sah.');
    }
}

function turunkanKunciPaketAES(rahasiaBersama: Buffer, epkBytes: Buffer, pkServerBytes: Buffer): Buffer {
    if (rahasiaBersama.every((b) => b === 0)) {
        throw new KunciTidakValid('Shared secret X25519 bernilai nol (titik lemah) ditolak.');
    }
    const info = Buffer.concat([INFO_HIBRIDA, epkBytes, pkServerBytes]);
    return Buffer.from(hkdfSync('sha256', rahasiaBersama, Buffer.alloc(0), info, 32));
}

/**
 * Membungkus data untuk pemilik kunci publik X25519 menggunakan kunci sementara per paket.
 */
export function bungkusHibrida(
    publikServerHex: string,
    plaintext: Buffer,
    aad: Buffer
): Buffer {
    const pkServer = muatPublikX25519DariHex(publikServerHex);
    const pkServerBytes = dapatkanPublikX25519Bytes(pkServer);

    const { privateKey: ephemPriv, publicKey: ephemPub } = generateKeyPairSync('x25519');
    const epkBytes = dapatkanPublikX25519Bytes(ephemPub);

    const rahasia = diffieHellman({ privateKey: ephemPriv, publicKey: pkServer });
    const kAes = turunkanKunciPaketAES(rahasia, epkBytes, pkServerBytes);

    const nonce = randomBytes(PANJANG_NONCE_HIBRIDA);
    const cipher = createCipheriv('aes-256-gcm', kAes, nonce);
    cipher.setAAD(aad);

    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();

    return Buffer.concat([epkBytes, nonce, ciphertext, tag]);
}

/**
 * Membuka amplop hibrida di sisi server. Gagal tertutup (throws) jika tag, AAD, atau epk tidak sah.
 */
export function bukaHibrida(
    privatServer: KeyObject,
    paket: Buffer,
    aad: Buffer
): Buffer {
    if (!Buffer.isBuffer(paket) || paket.length < PANJANG_MIN_PAKET) {
        throw new Error('Paket hibrida terlalu pendek atau bukan Buffer valid.');
    }

    const epkBytes = paket.subarray(0, PANJANG_EPK);
    if (epkBytes.every((b) => b === 0)) {
        throw new KunciTidakValid('Kunci publik sementara (epk) bernilai nol ditolak.');
    }

    const nonce = paket.subarray(PANJANG_EPK, PANJANG_EPK + PANJANG_NONCE_HIBRIDA);
    const tag = paket.subarray(paket.length - PANJANG_TAG_HIBRIDA);
    const ciphertext = paket.subarray(
        PANJANG_EPK + PANJANG_NONCE_HIBRIDA,
        paket.length - PANJANG_TAG_HIBRIDA
    );

    const epkPub = createPublicKey({
        key: Buffer.concat([X25519_SPKI_PREFIX, epkBytes]),
        format: 'der',
        type: 'spki',
    });

    const pkServerBytes = dapatkanPublikX25519Bytes(privatServer);
    const rahasia = diffieHellman({ privateKey: privatServer, publicKey: epkPub });
    const kAes = turunkanKunciPaketAES(rahasia, epkBytes, pkServerBytes);

    const decipher = createDecipheriv('aes-256-gcm', kAes, nonce);
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);

    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}
