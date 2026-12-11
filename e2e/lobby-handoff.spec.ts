import { test, expect } from "@playwright/test";

test.describe("Co-op lobby handoff & mobile", () => {
  test("host navigates away → guest becomes host and sees Start within ~7s", async ({ browser }) => {
    const hostCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const host = await hostCtx.newPage();
    const guest = await guestCtx.newPage();

    await host.goto("/");
    await host.waitForLoadState("networkidle");
    await host.locator('[data-testid="nickname-input"]').fill("HostPlayer");
    await host.locator('[data-testid="create-room"]').click();
    await host.waitForURL(/\/room\/(?!NEW)[A-HJ-NP-Z]{4}/, { timeout: 10000 });
    const roomUrl = host.url();

    await guest.goto(roomUrl);
    await guest.waitForLoadState("networkidle");
    await guest.getByLabel("Nickname").fill("GuestPlayer");
    await guest.getByRole("button", { name: "Join" }).click();
    await expect(guest.getByTestId("member-1")).toContainText("GuestPlayer", { timeout: 5000 });
    await expect(guest.getByTestId("waiting-host-start")).toBeVisible();

    // Host leaves the room by navigating away
    await host.goto("/");
    await host.waitForLoadState("networkidle");

    // Guest should become host and see Start within ~7s (5s grace + buffer)
    await expect(guest.getByTestId("start-button")).toBeVisible({ timeout: 8000 });
    await expect(guest.getByTestId("member-0")).toContainText("GuestPlayer");
    await expect(guest.getByTestId("leave-toast")).toContainText(/left the room|saiu da sala/, { timeout: 2000 });

    await hostCtx.close();
    await guestCtx.close();
  });

  test("guest leaves → host sees left toast and list drops them", async ({ browser }) => {
    const hostCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const host = await hostCtx.newPage();
    const guest = await guestCtx.newPage();

    await host.goto("/");
    await host.locator('[data-testid="nickname-input"]').fill("HostPlayer");
    await host.locator('[data-testid="create-room"]').click();
    await host.waitForURL(/\/room\/(?!NEW)[A-HJ-NP-Z]{4}/, { timeout: 10000 });
    const roomUrl = host.url();

    await guest.goto(roomUrl);
    await guest.getByLabel("Nickname").fill("Leaver");
    await guest.getByRole("button", { name: "Join" }).click();
    await expect(host.getByTestId("member-1")).toContainText("Leaver", { timeout: 5000 });

    await guest.goto("/");
    await guest.waitForLoadState("networkidle");

    await expect(host.getByTestId("leave-toast")).toContainText(/Leaver (left the room|saiu da sala)/, {
      timeout: 8000,
    });
    await expect(host.getByTestId("member-1")).toHaveCount(0, { timeout: 2000 });
    // Toast expires with useRoom notice (~8s)
    await expect(host.getByTestId("leave-toast")).toHaveCount(0, { timeout: 12000 });

    await hostCtx.close();
    await guestCtx.close();
  });

  test("guest closes mid-level → host returns to lobby within ~35s with notice", async ({ browser }) => {
    test.setTimeout(90_000);
    const hostCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const host = await hostCtx.newPage();
    const guest = await guestCtx.newPage();

    await host.goto("/");
    await host.locator('[data-testid="nickname-input"]').fill("HostPlayer");
    await host.locator('[data-testid="create-room"]').click();
    await host.waitForURL(/\/room\/(?!NEW)[A-HJ-NP-Z]{4}/, { timeout: 10000 });
    const roomUrl = host.url();

    await guest.goto(roomUrl);
    await guest.getByLabel("Nickname").fill("GuestMid");
    await guest.getByRole("button", { name: "Join" }).click();
    await expect(host.getByTestId("member-1")).toContainText("GuestMid", { timeout: 5000 });

    await host.locator("button:has-text('1-1')").first().click();
    await host.getByTestId("start-button").click();
    await expect(host.locator("canvas[data-testid='game-canvas']")).toBeVisible({ timeout: 5000 });
    await expect(guest.locator("canvas[data-testid='game-canvas']")).toBeVisible({ timeout: 5000 });

    // Guest leaves mid-level (navigate away so the WS closes cleanly)
    await guest.goto("/");
    await guest.waitForLoadState("networkidle");

    // Host should see reconnect overlay during grace
    await expect(host.getByTestId("reconnect-overlay")).toBeVisible({ timeout: 5000 });
    await expect(host.getByTestId("reconnect-wait")).toContainText(/GuestMid/);
    await expect(host.getByTestId("back-to-lobby")).toBeVisible();

    // After ~30s grace, back in lobby alone with leave notice
    await expect(host.getByTestId("start-button")).toBeVisible({ timeout: 40000 });
    await expect(host.getByTestId("leave-toast")).toContainText(/GuestMid (left the room|saiu da sala)/, {
      timeout: 5000,
    });
    await expect(host.getByTestId("member-0")).toContainText("HostPlayer");
    await expect(host.getByTestId("member-1")).toHaveCount(0);
    // Host can Start again (disabled until 2 players — still visible)
    await expect(host.getByTestId("start-button")).toBeDisabled();

    await hostCtx.close();
    await guestCtx.close();
  });

  test("mobile 390x844: home subhead + Create room visible; lobby Start sticky", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const subhead = page.getByTestId("home-subhead");
    await expect(subhead).toBeVisible();
    const create = page.getByTestId("create-room");
    await expect(create).toBeVisible();

    // Above the fold: both in viewport without scrolling
    const subBox = await subhead.boundingBox();
    const createBox = await create.boundingBox();
    expect(subBox).toBeTruthy();
    expect(createBox).toBeTruthy();
    expect(subBox!.y + subBox!.height).toBeLessThan(844);
    expect(createBox!.y + createBox!.height).toBeLessThan(844);

    await page.locator('[data-testid="nickname-input"]').fill("MobileHost");
    await create.click();
    await page.waitForURL(/\/room\/(?!NEW)[A-HJ-NP-Z]{4}/, { timeout: 20000 });

    await expect(page.getByTestId("waiting-friends")).toBeVisible();
    const start = page.getByTestId("start-button-mobile");
    await expect(start).toBeVisible();
    const startBox = await start.boundingBox();
    expect(startBox).toBeTruthy();
    expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(844);

    await context.close();
  });
});
