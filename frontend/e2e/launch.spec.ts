import { expect, test } from "@playwright/test";

test("shows the unconfigured authentication state with exact setup guidance", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /your workspace starts here/i })).toBeVisible();
  const variables = page.locator(".setup-code code");
  await expect(variables).toContainText("VITE_SUPABASE_URL");
  await expect(variables).toContainText("VITE_SUPABASE_PUBLISHABLE_KEY");
  await expect(page.getByText(/restart Vite/i)).toBeVisible();
});

test("keeps the setup page usable on a phone sized screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /your workspace starts here/i })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
