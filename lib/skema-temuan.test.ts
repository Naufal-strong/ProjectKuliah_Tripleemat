import { describe, expect, it } from "vitest";
import { skemaTemuan } from "./skema/temuan";

describe("skemaTemuan", () => {
  const sah = { findingId: "F1", title: "Judul", category: "XX", severity: "high", description: "Deskripsi", remediation: "Perbaiki" };
  it("menerima data sah dan mengosongkan rujukan", () => {
    expect(skemaTemuan.safeParse({ ...sah, cwe: "", asvsRef: "" }).success).toBe(true);
  });
  it.each([["severity salah", { ...sah, severity: "fatal" }], ["judul pendek", { ...sah, title: "x" }], ["field ekstra", { ...sah, pemilikId: "x" }]])("menolak %s", (_name, data) => {
    expect(skemaTemuan.safeParse(data).success).toBe(false);
  });
});
