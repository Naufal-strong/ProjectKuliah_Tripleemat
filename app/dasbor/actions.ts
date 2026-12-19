"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { skemaIdTarget, skemaTarget } from "@/lib/skema";
import { buatTargetMilik, hapusTargetMilik } from "@/lib/layanan/target";

export type StatusAksi = { pesan?: string };

export async function hapusTarget(
  _s: StatusAksi,
  fd: FormData,
): Promise<StatusAksi> {
  const p = await ambilSesi(); // 1. sesi
  if (!p) return { pesan: "Silakan masuk terlebih dahulu." };

  const id = skemaIdTarget.safeParse(fd.get("id")); // 2. validasi
  if (!id.success) return { pesan: "ID target tidak valid." };

  const terhapus = await hapusTargetMilik(p, id.data); // 3. kepemilikan di kueri
  if (!terhapus) return { pesan: "Target tidak ditemukan." };

  revalidatePath("/dasbor");
  revalidatePath("/target");
  revalidateTag("target", "max");
  return { pesan: "Target dihapus." };
}

export async function buatTarget(
  _s: StatusAksi,
  fd: FormData,
): Promise<StatusAksi> {
  const p = await ambilSesi();
  if (!p) return { pesan: "Silakan masuk terlebih dahulu." };
  if (!boleh(p, "target:buat")) return { pesan: "Akses ditolak." };

  const mentah = Object.fromEntries(fd);
  const notifyRaw = fd.get("notifyOnComplete");
  const h = skemaTarget.safeParse({
    ...mentah,
    notifyOnComplete:
      notifyRaw === "on" || notifyRaw === "true" || notifyRaw === "1"
        ? "on"
        : "false",
  }); // tanpa pemilikId
  if (!h.success) return { pesan: "Periksa kembali isian formulir." };

  try {
    await buatTargetMilik(p, h.data);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { pesan: "URL target sudah terdaftar." };
    }
    throw e;
  }

  revalidatePath("/dasbor");
  revalidatePath("/target");
  revalidateTag("target", "max");
  return { pesan: "Target tersimpan." };
}
