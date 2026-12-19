import "server-only";

type Jenis = "akses_ditolak" | "login_gagal";
type Nilai = string | number;

// Jangan pernah mengirim kata sandi, token, atau cookie ke fungsi ini
export function catatKejadian(jenis: Jenis, data: Record<string, Nilai>) {
  console.warn(
    JSON.stringify({ waktu: new Date().toISOString(), jenis, ...data }),
  );
}

// ani@contoh.test menjadi a***@contoh.test
export const samarkanEmail = (email: string) =>
  email.replace(/^(.).*@/, "$1***@");
