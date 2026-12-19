import { revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { kolomTarget } from "@/lib/data";
import { ambilSesi } from "@/lib/dal";
import { cakupanTarget } from "@/lib/otorisasi";
import { hapusTargetMilik } from "@/lib/layanan/target";
import { catatKejadian } from "@/lib/log-keamanan";
import { bacaId, bacaJson, galatValidasi, problem } from "@/lib/api/problem";
import { skemaTargetUbah } from "@/lib/skema";

type Ctx = { params: Promise<{ id: string }> };

const belumMasuk = () =>
  problem(401, "Unauthorized", { detail: "Silakan masuk terlebih dahulu." });

const idTidakSah = () =>
  problem(400, "Bad Request", {
    detail: "Format ID target harus scan-YYYY-NNN (contoh: scan-2026-001).",
  });

const tidakAda = () =>
  problem(404, "Not Found", { detail: "Target tidak ditemukan." });

const duplikatUnik = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// GET /api/v1/target/{id}
export async function GET(_request: Request, { params }: Ctx) {
  const p = await ambilSesi();
  if (!p) return belumMasuk();

  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const target = await prisma.target.findFirst({
    where: { id, ...cakupanTarget(p) },
    select: kolomTarget,
  });
  return target ? Response.json(target) : tidakAda();
}

// PATCH /api/v1/target/{id}
export async function PATCH(request: Request, { params }: Ctx) {
  const p = await ambilSesi();
  if (!p) return belumMasuk();

  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  const body = await bacaJson(request);
  if (!body.ok) return body.res;

  const hasil = skemaTargetUbah.safeParse(body.data);
  if (!hasil.success) return galatValidasi(hasil.error);

  try {
    // ADMIN boleh semua target; peran lain hanya target miliknya
    const cakupan = p.peran === "ADMIN" ? {} : { pemilikId: p.id };
    const { count } = await prisma.target.updateMany({
      where: { id, ...cakupan },
      data: hasil.data,
    });

    if (count === 0) {
      catatKejadian("akses_ditolak", {
        userId: p.id,
        targetId: id,
        rute: "PATCH /api/v1/target/[id]",
      });
      return tidakAda();
    }

    revalidateTag("target", "max");
    return Response.json({ id, ...hasil.data });
  } catch (e) {
    if (duplikatUnik(e)) {
      return problem(409, "Conflict", {
        detail: "URL target ini sudah terdaftar pada target lain.",
      });
    }
    throw e;
  }
}

// DELETE /api/v1/target/{id}
export async function DELETE(_request: Request, { params }: Ctx) {
  const p = await ambilSesi();
  if (!p) return belumMasuk();

  const id = await bacaId(params);
  if (id === null) return idTidakSah();

  if (!(await hapusTargetMilik(p, id))) {
    // Tidak ada atau milik orang lain: jawaban sama agar ID tidak terkonfirmasi
    return tidakAda();
  }

  revalidateTag("target", "max");
  return new Response(null, { status: 204 });
}
