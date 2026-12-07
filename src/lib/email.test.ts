import { describe, expect, it, vi, beforeEach } from "vitest";
import { inboxKey, sendOwnerNotification } from "./email";

describe("inboxKey", () => {
  it("variações que caem na mesma caixa dividem o limite", () => {
    expect(inboxKey("ana+1@x.com")).toBe("ana@x.com");
    expect(inboxKey("a.n.a+spam@gmail.com")).toBe("ana@gmail.com");
    expect(inboxKey("ana@googlemail.com")).toBe("ana@gmail.com");
    expect(inboxKey("a.na@x.com")).toBe("a.na@x.com"); // fora do Gmail o ponto conta
  });
});

describe("sendOwnerNotification", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  it("logs warning and returns early if OWNER_NOTIFY_EMAIL is not set", async () => {
    delete process.env.OWNER_NOTIFY_EMAIL;
    const warnSpy = vi.spyOn(console, "warn");

    await sendOwnerNotification({
      eventType: "payment",
      amountCents: 990,
      currency: "BRL",
      provider: "stripe",
      playerEmail: "player@example.com",
      passGranted: true,
    });

    expect(warnSpy).toHaveBeenCalledWith("OWNER_NOTIFY_EMAIL is not set - skipping owner notification");
  });

  it("includes all relevant details in notification", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined; // dev mode

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "payment",
      amountCents: 499,
      currency: "USD",
      provider: "stripe",
      playerEmail: "player@example.com",
      passGranted: true,
    });

    // Check that notification was logged (dev mode)
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Payment Received"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("USD 4.99"));
  });

  it("handles refund notifications", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined;

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "refund",
      amountCents: 990,
      currency: "BRL",
      provider: "abacatepay",
      playerEmail: "player@example.com",
      passGranted: false,
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Refund Processed"));
  });

  it("handles dispute notifications", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined;

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "dispute",
      amountCents: 499,
      currency: "USD",
      provider: "stripe",
      playerEmail: "player@example.com",
      passGranted: false,
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Dispute Filed"));
  });

  it("includes error message when pass grant fails", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined;

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "payment",
      amountCents: 990,
      currency: "BRL",
      provider: "stripe",
      playerEmail: "player@example.com",
      passGranted: false,
      passGrantError: "Database connection timeout",
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Database connection timeout"));
  });
});
