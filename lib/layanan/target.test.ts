import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  target: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
  temuan: { deleteMany: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("./../prisma", () => ({ prisma: mocks }));
const prisma = mocks;

import { cakupanTarget } from "../otorisasi";
import { daftarTargetMilik, hapusTargetMilik, buatTargetMilik } from "./target";

describe("layanan target", () => {
  it("meneruskan cakupan user", async () => {
    prisma.target.findMany.mockResolvedValue([]);
    await daftarTargetMilik({ id: "u1", peran: "PENGGUNA" });
    expect(prisma.target.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: cakupanTarget({ id: "u1", peran: "PENGGUNA" }) }));
  });
  it("mengembalikan false bila target tidak ditemukan", async () => {
    prisma.target.findFirst.mockResolvedValue(null);
    expect(await hapusTargetMilik({ id: "u1", peran: "PENGGUNA" }, "scan-2026-001")).toBe(false);
  });
  it("membuat target dengan pemilik sesi", async () => {
    prisma.target.findFirst.mockResolvedValue(null);
    prisma.target.create.mockResolvedValue({ id: "scan-2026-001" });
    await buatTargetMilik({ id: "u1", peran: "PENGGUNA" }, { label: "Tes", targetUrl: "https://tes.local", auditScope: "standard", asvsLevel: "L1", notifyOnComplete: false });
    expect(prisma.target.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ pemilikId: "u1" }) }));
  });
});
