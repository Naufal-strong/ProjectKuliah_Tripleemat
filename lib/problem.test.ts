import { describe, expect, it } from "vitest";
import { bacaId, bacaJson, problem } from "./api/problem";

describe("API problem helpers", () => {
  it("membuat RFC problem", async () => {
    const response = problem(403, "Forbidden");
    expect(response.status).toBe(403);
    expect(response.headers.get("Content-Type")).toBe("application/problem+json");
    expect(await response.json()).toEqual({ type: "about:blank", title: "Forbidden", status: 403 });
  });

  it("menolak JSON rusak dan array", async () => {
    const rusak = await bacaJson(new Request("http://uji", { method: "POST", body: "{" }));
    const array = await bacaJson(new Request("http://uji", { method: "POST", body: "[]", headers: { "content-type": "application/json" } }));
    expect(rusak.ok).toBe(false);
    expect(array.ok).toBe(false);
  });

  it.each([["scan-2026-001", "scan-2026-001"], ["salah", null]])("validasi ID", async (input, expected) => {
    expect(await bacaId(Promise.resolve({ id: input }))).toBe(expected);
  });
});
