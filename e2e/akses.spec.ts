import { test, expect } from "@playwright/test";

test("halaman scan terbuka", async ({ page }) => {
  await page.goto("/scan");
  await expect(page.getByRole("heading", { name: "Pemindai Pasif Keamanan & Header" })).toBeVisible();
});

test("endpoint tanpa sesi ditolak", async ({ request }) => {
  const response = await request.post("/api/v1/target", { data: { label: "Tanpa Sesi", targetUrl: "https://tanpa-sesi.uji.local", auditScope: "standard", asvsLevel: "L1" } });
  expect(response.status()).toBe(401);
});
