import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { problem } from "@/lib/api/problem";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", {
      detail: "Silakan masuk terlebih dahulu.",
    });
  }

  if (!boleh(p, "pengguna:lihat")) {
    return problem(403, "Forbidden", {
      detail: "Peran Anda tidak memiliki izin ini.",
    });
  }

  const data = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true },
    orderBy: { createdAt: "asc" },
  });

  return Response.json({ data });
}
