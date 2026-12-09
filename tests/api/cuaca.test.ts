import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/eksternal/cuaca", () => ({ ambilCuaca: vi.fn() }));
import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { GET } from "@/app/api/v1/cuaca/route";

describe("GET /api/v1/cuaca", () => {
  it("200 dan Cache-Control no-store bila data tersedia", async () => {
    vi.mocked(ambilCuaca).mockResolvedValue({
      suhuC: 30,
      waktu: "2026-10-16T15:30",
    });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      suhuC: 30,
      waktu: "2026-10-16T15:30",
    });
  });

  it("503 Problem Details bila layanan gagal", async () => {
    vi.mocked(ambilCuaca).mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(503);
    expect(res.headers.get("Content-Type")).toContain(
      "application/problem+json",
    );
  });
});
