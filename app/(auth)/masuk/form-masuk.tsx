"use client";

import { useActionState } from "react";
import Link from "next/link";
import { masuk } from "../actions";

export function FormMasuk() {
  const [status, aksi, pending] = useActionState(masuk, {});

  return (
    <form action={aksi} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-text-1">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="mt-1 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text-1"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-text-1">
          Kata sandi
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-1 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text-1"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-text hover:brightness-110 disabled:opacity-60"
      >
        {pending ? "Memproses..." : "Masuk"}
      </button>

      {status.pesan && (
        <p aria-live="polite" className="text-sm text-red-400">
          {status.pesan}
        </p>
      )}

      <p className="text-xs text-text-3 text-center">
        Belum punya akun?{" "}
        <Link href="/daftar" className="text-accent underline">
          Daftar di sini
        </Link>
      </p>
    </form>
  );
}
