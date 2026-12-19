import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));

import { ambilSesi } from "@/lib/dal";
import { DELETE } from "@/app/api/v1/target/[id]/route";
import { GET as daftarPengguna } from "@/app/api/v1/pengguna/route";
import type { Pengguna } from "@/lib/otorisasi";
import { A, ADMIN, B, buatDataUji } from "../data-uji";

const sebagai = (p: Pengguna | null) =>
  vi.mocked(ambilSesi).mockResolvedValue(p);

let id = "";
const hapus = () =>
  DELETE(new Request(`http://localhost/api/v1/target/${id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id }),
  });

beforeEach(async () => {
  id = (await buatDataUji()).id;
});

describe("DELETE /api/v1/target/{id}", () => {
  it.each<[string, Pengguna | null, number]>([
    ["tanpa sesi", null, 401],
    ["pengguna lain (IDOR)", B, 404],
    ["pemilik", A, 204],
    ["admin", ADMIN, 204],
  ])("%s menghasilkan %i", async (_nama, p, status) => {
    sebagai(p);
    expect((await hapus()).status).toBe(status);
  });
});

describe("GET /api/v1/pengguna", () => {
  it.each<[Pengguna | null, number]>([
    [null, 401],
    [A, 403],
    [ADMIN, 200],
  ])("sesi %o menghasilkan %i", async (p, status) => {
    sebagai(p);
    expect((await daftarPengguna()).status).toBe(status);
  });
});
