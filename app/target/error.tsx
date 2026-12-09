"use client";

import { useEffect } from "react";

export default function GalatKatalogTarget({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("galat katalog", error.digest);
  }, [error]);

  return (
    <main
      id="main-content"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
      role="alert"
    >
      <h1 className="text-2xl font-bold text-text-1">Katalog gagal dimuat</h1>
      <p className="mt-2 text-sm text-text-2">Periksa koneksi Anda, lalu coba lagi.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-text hover:brightness-110 transition-[filter]"
      >
        Coba lagi
      </button>
    </main>
  );
}
