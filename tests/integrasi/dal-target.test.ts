import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { cakupanTarget } from "@/lib/otorisasi";
import { bersihkanDb, buatAkunUji, buatTargetUji } from "../fixture";

describe("DAL target", () => {
  beforeEach(async () => {
    await bersihkanDb();
    await buatAkunUji("uji-1");
    await buatAkunUji("uji-2");
    await buatTargetUji("uji-1", "scan-2026-901");
    await buatTargetUji("uji-2", "scan-2026-902");
  });

  it("daftar hanya berisi milik pemanggil", async () => {
    const data = await prisma.target.findMany({ where: cakupanTarget({ id: "uji-1", peran: "PENGGUNA" }) });
    expect(data.map((target) => target.id)).toEqual(["scan-2026-901"]);
  });

  it("mengambil milik orang lain menghasilkan null", async () => {
    const data = await prisma.target.findFirst({ where: { id: "scan-2026-902", ...cakupanTarget({ id: "uji-1", peran: "PENGGUNA" }) } });
    expect(data).toBeNull();
  });

  it("menghapus milik orang lain tidak menghapus apa pun", async () => {
    const hasil = await prisma.target.deleteMany({ where: { id: "scan-2026-902", ...cakupanTarget({ id: "uji-1", peran: "PENGGUNA" }) } });
    expect(hasil.count).toBe(0);
    expect(await prisma.target.findUnique({ where: { id: "scan-2026-902" } })).not.toBeNull();
  });
});
