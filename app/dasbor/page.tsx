import { Suspense } from "react";
import Link from "next/link";
import { sesiWajib } from "@/lib/dal";
import { daftarTargetMilik } from "@/lib/layanan/target";
import { FormHapusTarget } from "./form-hapus-target";
import { PageHeader } from "@/src/components/ui/PageHeader";

export default function HalamanDasbor() {
  return (
    <main id="main-content" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="DASBOR AUDITOR"
        title="Target Audit Saya"
        description="Daftar target audit dalam cakupan akun Anda."
      />

      <Suspense
        fallback={
          <p className="mt-4 text-sm text-text-3">Memuat target audit Anda…</p>
        }
      >
        <DaftarMilik />
      </Suspense>
    </main>
  );
}

async function DaftarMilik() {
  const p = await sesiWajib(); // tanpa sesi: dialihkan ke /masuk
  const targets = await daftarTargetMilik(p); // ADMIN melihat semua target

  if (targets.length === 0) {
    return (
      <p className="mt-4 text-sm text-text-2">
        Belum ada target audit pada akun Anda.
      </p>
    );
  }

  return (
    <ul className="mt-4 space-y-3">
      {targets.map((target) => (
        <li
          key={target.id}
          className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-1 p-4"
        >
          <div className="min-w-0">
            <Link
              href={`/target/${target.id}`}
              className="font-semibold text-text-1 hover:text-accent transition-colors"
            >
              {target.label}
            </Link>
            <p className="text-xs font-mono text-text-3 truncate">
              {target.id} · {target.targetUrl} · {target.auditScope} ({target.asvsLevel})
            </p>
          </div>
          <FormHapusTarget id={target.id} />
        </li>
      ))}
    </ul>
  );
}
