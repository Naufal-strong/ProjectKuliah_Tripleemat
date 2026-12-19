import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/otorisasi";

export const A: Pengguna = { id: "uji-a", peran: "PENGGUNA" };
export const B: Pengguna = { id: "uji-b", peran: "PENGGUNA" };
export const ADMIN: Pengguna = { id: "uji-admin", peran: "ADMIN" };

const akun = (p: Pengguna) => ({
  id: p.id,
  name: p.id,
  email: `${p.id}@contoh.test`,
  emailVerified: false,
  role: p.peran,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export async function buatDataUji() {
  await prisma.temuan.deleteMany();
  await prisma.target.deleteMany();
  await prisma.user.deleteMany({
    where: { email: { endsWith: "@contoh.test" } },
  });
  await prisma.user.createMany({ data: [A, B, ADMIN].map(akun) });

  return prisma.target.create({
    data: {
      id: "scan-2026-001",
      label: "Portal Akademik Uji",
      targetUrl: "https://portal-uji.kampus.ac.id",
      auditScope: "full",
      asvsLevel: "L2",
      notifyOnComplete: true,
      pemilikId: A.id,
    },
  });
}
