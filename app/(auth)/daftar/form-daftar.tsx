"use client";

import { useActionState } from "react";
import Link from "next/link";
import { daftar } from "../actions";

export function FormDaftar() {
  const [status, aksi, pending] = useActionState(daftar, {});

  return (
    <form action={aksi} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-text-1">
          Nama
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          required
          className="mt-1 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text-1"
        />
      </div>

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
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          className="mt-1 w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text-1"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-text hover:brightness-110 disabled:opacity-60"
      >
        {pending ? "Memproses..." : "Daftar"}
      </button>

      {status.pesan && (
        <p aria-live="polite" className="text-sm text-red-400">
          {status.pesan}
        </p>
      )}

      <p className="text-xs text-text-3 text-center">
        Sudah punya akun?{" "}
        <Link href="/masuk" className="text-accent underline">
          Masuk di sini
        </Link>
      </p>
    </form>
  );
}
