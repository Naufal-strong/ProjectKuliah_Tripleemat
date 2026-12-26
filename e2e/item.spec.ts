import { test, expect } from "@playwright/test";

test("pengguna dapat membuka formulir target", async ({ page }) => {
  await page.goto("/scan");
  await expect(page.getByLabel("Nama / Label Target Audit")).toBeVisible();
  await expect(page.getByLabel("URL Aplikasi Web Target")).toBeVisible();
});
