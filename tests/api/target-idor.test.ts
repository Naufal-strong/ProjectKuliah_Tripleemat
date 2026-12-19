import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    target: {
      updateMany: vi.fn(),
    },
  },
}));

import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { PATCH } from "@/app/api/v1/target/[id]/route";

const ubah = (id: string) =>
  PATCH(
    new Request(`http://localhost/api/v1/target/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: "Judul baru diperbarui" }),
    }),
    { params: Promise.resolve({ id }) },
  );

describe("PATCH /api/v1/target/[id] (Uji IDOR)", () => {
  it("tanpa sesi menghasilkan 401", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    expect((await ubah("scan-2026-001")).status).toBe(401);
  });

  it("Budi (PENGGUNA) tidak dapat mengubah target milik Ani (IDOR -> 404)", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-budi", peran: "PENGGUNA" });
    vi.mocked(prisma.target.updateMany).mockResolvedValue({ count: 0 });

    const res = await ubah("scan-2026-001");
    expect(res.status).toBe(404);
    expect(prisma.target.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "scan-2026-001", pemilikId: "u-budi" },
      }),
    );
  });

  it("ADMIN dapat mengubah target milik Ani (200) tanpa pembatasan pemilikId", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({ id: "u-admin", peran: "ADMIN" });
    vi.mocked(prisma.target.updateMany).mockResolvedValue({ count: 1 });

    const res = await ubah("scan-2026-001");
    expect(res.status).toBe(200);
    expect(prisma.target.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "scan-2026-001" },
      }),
    );
  });
});
