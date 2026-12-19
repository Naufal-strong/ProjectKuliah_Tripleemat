import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { kolomTarget } from "@/lib/data";
import { cakupanTarget, type Pengguna } from "@/lib/otorisasi";
import type { MasukanTarget } from "@/lib/skema";

// Data bersama: sama untuk semua pengunjung dan jarang berubah
export async function daftarTargetPublik() {
  "use cache";
  cacheLife("hours");
  cacheTag("target");

  const targets = await prisma.target.findMany({
    select: {
      ...kolomTarget,
      temuan: {
        select: {
          id: true,
          findingId: true,
          title: true,
          category: true,
          severity: true,
          description: true,
          remediation: true,
          cwe: true,
          asvsRef: true,
          dibuatPada: true,
        },
        orderBy: { dibuatPada: "desc" },
      },
    },
    orderBy: { id: "asc" },
  });

  return { targets, diambilPada: new Date().toISOString() };
}

export function daftarTargetMilik(p: Pengguna) {
  return prisma.target.findMany({
    where: cakupanTarget(p),
    select: {
      id: true,
      label: true,
      targetUrl: true,
      auditScope: true,
      asvsLevel: true,
    },
    orderBy: { dibuatPada: "desc" },
  });
}

export async function hapusTargetMilik(p: Pengguna, id: string): Promise<boolean> {
  const target = await prisma.target.findFirst({
    where: { id, ...cakupanTarget(p) },
    select: { id: true },
  });
  if (!target) return false;

  await prisma.$transaction([
    prisma.temuan.deleteMany({ where: { targetId: id } }),
    prisma.target.delete({ where: { id } }),
  ]);
  return true;
}

export async function buatTargetMilik(p: Pengguna, data: MasukanTarget) {
  const tahun = new Date().getFullYear();
  const prefiks = `scan-${tahun}-`;
  const terakhir = await prisma.target.findFirst({
    where: { id: { startsWith: prefiks } },
    orderBy: { id: "desc" },
    select: { id: true },
  });

  const nomorTerakhir = terakhir
    ? Number.parseInt(terakhir.id.slice(prefiks.length), 10) || 0
    : 0;
  const id = `${prefiks}${String(nomorTerakhir + 1).padStart(3, "0")}`;

  // pemilikId selalu dari sesi, tidak pernah dari formulir
  return prisma.target.create({
    data: {
      id,
      ...data,
      pemilikId: p.id,
    },
  });
}
