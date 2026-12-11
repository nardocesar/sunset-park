import { test, expect } from "@playwright/test";

test.describe("Solo to co-op flow", () => {
  test("solo start shows control hints and arrow", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    await page.goto("/solo");
    await page.waitForLoadState("networkidle");
    
    // Should show controls in pre-game screen
    await expect(page.locator("text=Controls")).toBeVisible();
    await expect(page.locator("text=Move left/right")).toBeVisible();
    
    // Click Start
    await page.locator("button:has-text('Start')").click();
    
    // Wait for game to load
    await page.waitForTimeout(1000);
    
    // Controls overlay should be visible for first 5s
    const hintsOverlay = page.locator("text=Move").or(page.locator("text=Mover")).first();
    await expect(hintsOverlay).toBeVisible({ timeout: 2000 });
    
    // Arrow should be visible via testid
    const arrow = page.locator('[data-testid="move-arrow"]');
    await expect(arrow).toBeVisible();
    
    expect(errors).toEqual([]);
  });

  test("death screen CTA creates room (with saved nick)", async ({ page, context }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    // Set nickname directly in localStorage before opening page
    await context.addInitScript(() => {
      localStorage.setItem("sunset:nick", "TestPlayer");
    });
    
    // Go to solo
    await page.goto("/solo");
    await page.waitForLoadState("networkidle");
    
    await page.locator("button:has-text('Start')").click();
    await page.waitForTimeout(1000);
    
    // Die for real: hold right arrow to move into the gap
    await page.keyboard.down("ArrowRight");
    
    // Wait for death card to appear (up to 8s)
    const deathCard = page.locator("text=Play with a friend").or(page.locator("text=Jogar com um amigo"));
    await expect(deathCard).toBeVisible({ timeout: 8000 });
    
    // Release key
    await page.keyboard.up("ArrowRight");
    
    // Click the CTA
    await deathCard.click();
    
    // Should navigate to room lobby
    await expect(page).toHaveURL(/\/room\/.+/, { timeout: 5000 });
    await page.waitForLoadState("networkidle");
    
    // Should be in lobby with "Copy invite link" visible
    await expect(page.locator("text=Copy invite link")).toBeVisible({ timeout: 3000 });
    
    expect(errors).toEqual([]);
  });

  test("home page loads without errors (pt-BR and en-US)", async ({ page, context }) => {
    // PT-BR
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

    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);

    // EN-US (reload with different locale)
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "language", {
        get: () => "en-US",
      });
    });
    
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("2-player room match starts successfully", async ({ browser }) => {
    // Create two separate browser contexts for two players
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const player1 = await context1.newPage();
    const player2 = await context2.newPage();
    
    const errors: string[] = [];
    player1.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("WebSocket")) {
        errors.push(`P1: ${msg.text()}`);
      }
    });
    player2.on("console", (msg) => {
      if (msg.type() === "error" && !msg.text().includes("WebSocket")) {
        errors.push(`P2: ${msg.text()}`);
      }
    });

    // Player 1: Create room
    await player1.goto("/");
    await player1.waitForLoadState("networkidle");

    const p1Nick = player1.locator('[data-testid="nickname-input"]');
    await p1Nick.fill("Player1");
    
    const createButton = player1.locator("button:has-text('Create room')").or(player1.locator("button:has-text('Criar sala')"));
    await createButton.click();
    
    // Wait for URL with actual room code (not "NEW")
    await player1.waitForURL(/\/room\/(?!NEW)[A-HJ-NP-Z]{4}/, { timeout: 10000 });
    await player1.waitForLoadState("networkidle");
    
    // Extract room code from URL
    const roomUrl = player1.url();
    const roomCode = roomUrl.split("/room/")[1];
    
    // Player 2: Join room
    await player2.goto("/");
    await player2.waitForLoadState("networkidle");
    
    const p2Nick = player2.locator('[data-testid="nickname-input"]');
    await p2Nick.fill("Player2");
    
    const codeInput = player2.locator('input[maxlength="4"]');
    await codeInput.fill(roomCode);
    
    const joinButton = player2.locator("button:has-text('Join')").or(player2.locator("button:has-text('Entrar')"));
    await joinButton.click();
    
    await player2.waitForURL(/\/room\/.+/, { timeout: 10000 });
    await player2.waitForLoadState("networkidle");
    
    // Player 1 picks a level - click actual level button, not the paragraph
    await player1.waitForTimeout(1000);
    const levelButton = player1.locator("button:has-text('1-1')").first();
    await levelButton.click();
    
    // Player 1 starts match
    await player1.waitForTimeout(500);
    const startButton = player1.locator("button:has-text('Start')").or(player1.locator("button:has-text('Começar')"));
    await startButton.click();
    
    // Both players should see game canvas
    await expect(player1.locator("canvas[data-testid='game-canvas']")).toBeVisible({ timeout: 5000 });
    await expect(player2.locator("canvas[data-testid='game-canvas']")).toBeVisible({ timeout: 5000 });
    
    expect(errors).toEqual([]);
    
    await context1.close();
    await context2.close();
  });
});
