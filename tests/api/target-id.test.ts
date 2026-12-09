import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { revalidateTag } from "next/cache";
import { DELETE, GET, PATCH } from "@/app/api/v1/target/[id]/route";
import { GET as GET_TEMUAN } from "@/app/api/v1/target/[id]/temuan/route";
import { prisma } from "@/lib/prisma";

const req = (id: string, init?: RequestInit) =>
  new Request(`http://localhost/api/v1/target/${id}`, init);
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const jsonPatch = (body: unknown): RequestInit => ({
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

let id = "";

beforeEach(async () => {
  await prisma.temuan.deleteMany();
  await prisma.target.deleteMany();
  const target = await prisma.target.create({
    data: {
      id: "scan-2026-001",
      label: "Portal Akademik Uji",
      targetUrl: "https://portal-uji.kampus.ac.id",
      auditScope: "full",
      asvsLevel: "L2",
      notifyOnComplete: true,
    },
  });
  id = target.id;
});

describe("/api/v1/target/{id} dan /api/v1/target/{id}/temuan", () => {
  it("GET 200 untuk target yang ada", async () => {
    const res = await GET(req(id), ctx(id));
    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe(id);
  });

  it("GET 404 untuk target yang tidak ada", async () => {
    const res = await GET(req("scan-2026-999"), ctx("scan-2026-999"));
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("GET 400 untuk format ID tidak sah", async () => {
    const res = await GET(req("abc"), ctx("abc"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("PATCH 200 untuk pembaruan parsial sah dan memanggil revalidateTag", async () => {
    const res = await PATCH(req(id, jsonPatch({ notes: "Diperiksa Vitest" })), ctx(id));
    expect(res.status).toBe(200);
    expect((await res.json()).notes).toBe("Diperiksa Vitest");
    expect(revalidateTag).toHaveBeenCalledWith("target", "max");
  });

  it("PATCH 422 untuk body kosong {}", async () => {
    const res = await PATCH(req(id, jsonPatch({})), ctx(id));
    expect(res.status).toBe(422);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE 204 tanpa body, lalu GET 404", async () => {
    const resDel = await DELETE(req(id, { method: "DELETE" }), ctx(id));
    expect(resDel.status).toBe(204);
    expect(revalidateTag).toHaveBeenCalledWith("target", "max");

    const resGet = await GET(req(id), ctx(id));
    expect(resGet.status).toBe(404);
  });

  it("DELETE 404 untuk target yang tidak ada", async () => {
    const res = await DELETE(
      req("scan-2026-999", { method: "DELETE" }),
      ctx("scan-2026-999"),
    );
    expect(res.status).toBe(404);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE 409 jika target masih memiliki Temuan", async () => {
    await prisma.temuan.create({
      data: {
        targetId: id,
        findingId: "FIND-01",
        title: "Header CSP Hilang",
        category: "Header",
        severity: "medium",
        description: "Deskripsi temuan uji sintetis.",
        remediation: "Tambahkan header CSP.",
      },
    });

    const res = await DELETE(req(id, { method: "DELETE" }), ctx(id));
    expect(res.status).toBe(409);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("GET /api/v1/target/{id}/temuan 200 saat ada dan 404 saat tidak ada", async () => {
    await prisma.temuan.create({
      data: {
        targetId: id,
        findingId: "FIND-01",
        title: "Header CSP Hilang",
        category: "Header",
        severity: "medium",
        description: "Deskripsi temuan uji sintetis.",
        remediation: "Tambahkan header CSP.",
      },
    });

    const resOk = await GET_TEMUAN(req(id), ctx(id));
    expect(resOk.status).toBe(200);
    expect((await resOk.json()).data).toHaveLength(1);

    const res404 = await GET_TEMUAN(req("scan-2026-999"), ctx("scan-2026-999"));
    expect(res404.status).toBe(404);
  });
});
