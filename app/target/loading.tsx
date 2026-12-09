export default function MemuatKatalogTarget() {
  return (
    <main
      id="main-content"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
      aria-busy="true"
    >
      <p className="sr-only">Memuat katalog…</p>
      <div className="h-9 w-48 animate-pulse rounded bg-surface-2" />
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-44 animate-pulse rounded-2xl bg-surface-1 border border-border" />
        ))}
      </div>
    </main>
  );
}
