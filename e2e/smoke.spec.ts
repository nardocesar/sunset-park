import { expect, test } from "@playwright/test";

test("home renderiza o título", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sunset Park" })).toBeVisible();
});

test("headers de segurança presentes e a CSP não bloqueia nada da própria página", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) blocked.push(m.text());
  });
  const res = await page.goto("/");
  const h = res!.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
  await expect(page.getByRole("heading", { name: "Sunset Park" })).toBeVisible();
  expect(blocked).toEqual([]);
});
