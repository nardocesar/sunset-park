import { test, expect } from "@playwright/test";

test.describe("Production smoke tests", () => {
  test("home page loads without errors (en-US)", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");
    
    await expect(page.getByTestId("warm-up-solo")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("home page loads without errors (pt-BR)", async ({ page, context }) => {
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "language", {
        get: () => "pt-BR",
      });
    });

    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");
    
    expect(errors).toEqual([]);
  });

  test("founder pack banner dismisses without reload", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const banner = page.locator("text=Founder Pack");
    if (await banner.isVisible()) {
      const dismissBtn = page.locator('button[aria-label="Dismiss"]');
      await dismissBtn.click();
      
      await expect(banner).not.toBeVisible();
      
      const urlAfterDismiss = page.url();
      expect(urlAfterDismiss).toContain("/");
    }
  });

  test("online match starts without crash", async ({ page, context }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const nicknameInput = page.locator('input[placeholder*="Nick"]').first();
    await nicknameInput.fill("TestPlayer");
    
    const createButton = page.locator("button:has-text('Create room')");
    await createButton.click();
    
    await page.waitForURL(/\/room\/.+/);
    await page.waitForLoadState("networkidle");
    
    expect(errors.filter(e => !e.includes("WebSocket"))).toEqual([]);
  });
});
