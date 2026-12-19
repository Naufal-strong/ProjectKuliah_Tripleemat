"use client";

import { useActionState } from "react";
import { hapusTarget } from "./actions";

export function FormHapusTarget({ id }: { id: string }) {
  const [status, aksi, pending] = useActionState(hapusTarget, {});

  return (
    <form action={aksi} className="flex items-center gap-2 shrink-0">
      {/* nilai id dapat diubah pengguna; server tetap memeriksa pemilik */}
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950/40 disabled:opacity-60"
      >
        {pending ? "Menghapus..." : "Hapus"}
      </button>
      {status.pesan && (
        <span aria-live="polite" className="text-xs text-text-2">
          {status.pesan}
        </span>
      )}
    </form>
  );
}
