import { describe, expect, it } from "vitest";
import { boleh } from "./otorisasi";

describe("matriks otorisasi", () => {
  it.each([
    ["PENGGUNA", "target:buat", true], ["ADMIN", "target:buat", true],
    ["PENGGUNA", "target:kelola-semua", false], ["ADMIN", "target:kelola-semua", true],
    ["PENGGUNA", "pengguna:lihat", false], ["ADMIN", "pengguna:lihat", true],
    ["PENGGUNA", "pengguna:ubah-peran", false], ["ADMIN", "pengguna:ubah-peran", true],
  ] as const)("%s %s", (role, izin, hasil) => expect(boleh({ id: "u", peran: role }, izin)).toBe(hasil));
});
