import { prisma } from "@/lib/prisma";

export async function bersihkanDb() {
  if (!(process.env.DATABASE_URL ?? "").includes("_uji")) throw new Error("Database bukan _uji");
  await prisma.temuan.deleteMany();
  await prisma.target.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
}

export async function buatAkunUji(id: string, role: "PENGGUNA" | "ADMIN" = "PENGGUNA") {
  return prisma.user.create({
    data: { id, name: id, email: `${id}@uji.local`, emailVerified: true, role },
  });
}

export async function buatTargetUji(pemilikId: string, id: string, label = id) {
  return prisma.target.create({
    data: {
      id, label, targetUrl: `https://${id}.uji.local`, auditScope: "standard", asvsLevel: "L1", pemilikId,
    },
  });
}
