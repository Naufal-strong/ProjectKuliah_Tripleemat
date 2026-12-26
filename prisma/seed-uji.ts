import "dotenv/config";
import Module from "node:module";
const moduleLoader = Module as unknown as { _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown };
const originalLoad = moduleLoader._load;
moduleLoader._load = (request, parent, isMain) => request === "server-only" ? {} : originalLoad(request, parent, isMain);

async function main() {
  const [{ PrismaPg }, { PrismaClient }, { hashPassword }] = await Promise.all([
    import("@prisma/adapter-pg"), import("../generated/prisma/client"), import("@better-auth/utils/password"),
  ]);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  await prisma.temuan.deleteMany(); await prisma.target.deleteMany(); await prisma.session.deleteMany(); await prisma.account.deleteMany(); await prisma.user.deleteMany();
  const password = await hashPassword(process.env.SANDI_UJI ?? "SandiUji123!");
  const users = await Promise.all([
    prisma.user.create({ data: { id: "uji-pengguna-1", name: "Pengguna 1", email: "pengguna1@uji.local", emailVerified: true } }),
    prisma.user.create({ data: { id: "uji-pengguna-2", name: "Pengguna 2", email: "pengguna2@uji.local", emailVerified: true } }),
    prisma.user.create({ data: { id: "uji-admin", name: "Admin", email: "admin@uji.local", emailVerified: true, role: "ADMIN" } }),
  ]);
  for (const user of users) await prisma.account.create({ data: { id: `akun-${user.id}`, accountId: user.email, providerId: "credential", userId: user.id, password } });
  await prisma.target.createMany({ data: [
    { id: "scan-2026-900", label: "Target Pengguna 1", targetUrl: "https://target-900.uji.local", auditScope: "standard", asvsLevel: "L1", pemilikId: users[0].id },
    { id: "scan-2026-902", label: "Target Pengguna 2", targetUrl: "https://target-902.uji.local", auditScope: "standard", asvsLevel: "L1", pemilikId: users[1].id },
  ] });
  console.log("Seed uji selesai: 3 akun, 2 target"); await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
