import { describe, expect, it } from "vitest";
import { skemaTarget } from "./skema";

describe("skemaTarget", () => {
  const sah = { label: "ABC", targetUrl: "https://uji.local", auditScope: "standard", asvsLevel: "L1", notifyOnComplete: false };
  it.each([
    ["data sah", sah, true],
    ["batas label 3", { ...sah, label: "abc" }, true],
    ["spasi", { ...sah, label: "   " }, false],
    ["kategori salah", { ...sah, auditScope: "salah" }, false],
    ["pemilikId ekstra", { ...sah, pemilikId: "orang-lain" }, false],
  ])("%s", (_nama, data, valid) => expect(skemaTarget.safeParse(data).success).toBe(valid));
});
