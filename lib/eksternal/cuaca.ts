import "server-only";
import { z } from "zod";

const SkemaCuaca = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
  }),
});

export type Cuaca = {
  suhuC: number;
  waktu: string;
};

// Koordinat sekitar kampus Universitas Pertamina (dibulatkan)
export async function ambilCuaca(lat = -6.23, lon = 106.78): Promise<Cuaca | null> {
  const url = new URL(
    process.env.CUACA_API_URL ?? "https://api.open-meteo.com/v1/forecast",
  );
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("current", "temperature_2m");
  url.searchParams.set("timezone", "Asia/Jakarta");

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) {
      console.error("cuaca: status", res.status);
      return null;
    }

    const hasil = SkemaCuaca.safeParse(await res.json());
    if (!hasil.success) {
      console.error("cuaca: format respons berubah");
      return null;
    }

    const { temperature_2m, time } = hasil.data.current;
    return { suhuC: temperature_2m, waktu: time };
  } catch (e) {
    // TimeoutError (lebih dari 3 detik) atau galat jaringan/DNS
    console.error("cuaca: gagal", (e as Error).name);
    return null;
  }
}
