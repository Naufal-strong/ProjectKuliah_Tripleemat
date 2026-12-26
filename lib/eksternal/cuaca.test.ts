import { describe, expect, it, vi, afterEach } from "vitest";
vi.mock("server-only", () => ({}));
import { ambilCuaca } from "./cuaca";

afterEach(() => vi.restoreAllMocks());

describe("ambilCuaca", () => {
  it("mengembalikan data saat API berhasil", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ current: { temperature_2m: 30, time: "2026-12-26T10:00" } }), { status: 200 })));
    const hasil = await ambilCuaca();
    expect(hasil).toEqual({ suhuC: 30, waktu: "2026-12-26T10:00" });
  });

  it("mengembalikan null saat API gagal", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("gagal", { status: 500 })));
    expect(await ambilCuaca()).toBeNull();
  });

  it("mengembalikan null saat format respons tidak sah", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ current: {} }), { status: 200 })));
    expect(await ambilCuaca()).toBeNull();
  });

  it("mengembalikan null saat fetch melempar error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    expect(await ambilCuaca()).toBeNull();
  });
});
