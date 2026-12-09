import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { GET, POST } from "@/app/api/v1/target/route";
import { prisma } from "@/lib/prisma";

const URL_TARGET = "http://localhost/api/v1/target";

const kirimPost = (body: string) =>
  POST(
    new Request(URL_TARGET, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
    }),
  );

const baru = {
  label: "Portal Layanan Mahasiswa",
  targetUrl: "https://layanan-uji.kampus.ac.id",
  auditScope: "standard",
  asvsLevel: "L1",
  notifyOnComplete: false,
};

beforeEach(async () => {
  await prisma.temuan.deleteMany();
  await prisma.target.deleteMany();
  await prisma.target.create({
    data: {
      id: "scan-2026-001",
      label: "Portal Akademik Uji",
      targetUrl: "https://portal-uji.kampus.ac.id",
      auditScope: "full",
      asvsLevel: "L2",
      notifyOnComplete: true,
    },
  });
});

describe("GET dan POST /api/v1/target", () => {
  it("GET 200 berisi satu target dan meta paginasi", async () => {
    const res = await GET(new NextRequest(URL_TARGET));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toHaveLength(1);
    expect(json.meta).toEqual({ halaman: 1, batas: 10, total: 1 });
  });

  it("GET 400 saat parameter kueri batas melebihi 50", async () => {
    const res = await GET(new NextRequest(`${URL_TARGET}?batas=500`));
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("POST 201, header Location, dan cache ditandai basi", async () => {
    const res = await kirimPost(JSON.stringify(baru));
    expect(res.status).toBe(201);
    expect(res.headers.get("Location")).toMatch(/\/api\/v1\/target\/scan-\d{4}-\d{3}$/);
    expect(revalidateTag).toHaveBeenCalledWith("target", "max");
  });
});

describe("POST /api/v1/target menolak masukan salah", () => {
  it.each([
    ["JSON rusak", "{rusak", 400],
    ["label kosong", JSON.stringify({ ...baru, label: "" }), 422],
    ["auditScope di luar pilihan", JSON.stringify({ ...baru, auditScope: "pentest" }), 422],
    ["asvsLevel di luar pilihan", JSON.stringify({ ...baru, asvsLevel: "L4" }), 422],
    [
      "targetUrl duplikat",
      JSON.stringify({ ...baru, targetUrl: "https://portal-uji.kampus.ac.id" }),
      409,
    ],
  ])("%s -> %i", async (_nama, body, status) => {
    const res = await kirimPost(body);
    expect(res.status).toBe(status);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
