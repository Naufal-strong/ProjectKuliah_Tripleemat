import { ambilCuaca } from "@/lib/eksternal/cuaca";

// Server Component: berjalan saat permintaan, tidak di-cache
export default async function KartuCuaca() {
  const cuaca = await ambilCuaca();

  if (!cuaca) {
    return (
      <p
        role="status"
        className="rounded-xl border border-amber-400/60 bg-amber-950/30 p-3 text-sm text-amber-200"
      >
        Data suhu kampus belum tersedia. Katalog tetap dapat digunakan.
      </p>
    );
  }

  return (
    <p className="rounded-xl border border-border bg-surface-1 p-3 text-sm text-text-2">
      Suhu di sekitar kampus: <strong className="text-text-1">{cuaca.suhuC} °C</strong>{" "}
      (data pukul {cuaca.waktu.slice(11)} WIB, sumber Open-Meteo)
    </p>
  );
}
