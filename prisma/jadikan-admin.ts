import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const email = process.argv[2];

async function main() {
  if (!email) {
    throw new Error("Pakai: npx tsx prisma/jadikan-admin.ts <email>");
  }

  const u = await prisma.user.update({
    where: { email },
    data: { role: "ADMIN" },
    select: { email: true, role: true },
  });

  console.log("Peran diperbarui:", u);
}

main().finally(() => prisma.$disconnect());
