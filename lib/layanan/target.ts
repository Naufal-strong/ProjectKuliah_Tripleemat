import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { kolomTarget } from "@/lib/data";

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

  // Waktu pengambilan ikut tersimpan sehingga perilaku cache dapat diamati
  return { targets, diambilPada: new Date().toISOString() };
}
