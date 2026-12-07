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
    });

    expect(warnSpy).toHaveBeenCalledWith("OWNER_NOTIFY_EMAIL is not set - skipping owner notification");
  });

  it("handles successful payment notification", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined; // dev mode

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "payment",
      amountCents: 499,
      currency: "USD",
      provider: "stripe",
      playerEmail: "player@example.com",
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Payment Received"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("USD 4.99"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Sunset Pass granted"));
  });

  it("handles payment with grant error", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined;

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "payment",
      amountCents: 990,
      currency: "BRL",
      provider: "stripe",
      playerEmail: "player@example.com",
      passGrantError: "Database connection timeout",
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Payment Received"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("grant failed: Database connection timeout"));
  });

  it("handles refund notification", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined;

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "refund",
      amountCents: 990,
      currency: "BRL",
      provider: "abacatepay",
      playerEmail: "player@example.com",
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Refund Processed"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Sunset Pass revoked (refunded)"));
  });

  it("handles dispute opened notification", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined;

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "dispute_opened",
      amountCents: 499,
      currency: "USD",
      provider: "stripe",
      playerEmail: "player@example.com",
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Dispute Filed"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Sunset Pass revoked (dispute)"));
  });

  it("handles dispute won notification", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined;

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "dispute_won",
      amountCents: 499,
      currency: "USD",
      provider: "stripe",
      playerEmail: "player@example.com",
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Dispute Won"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Sunset Pass restored"));
  });

  it("handles dispute lost notification", async () => {
    process.env.OWNER_NOTIFY_EMAIL = "owner@example.com";
    process.env.RESEND_API_KEY = undefined;

    const logSpy = vi.spyOn(console, "log");

    await sendOwnerNotification({
      eventType: "dispute_lost",
      amountCents: 499,
      currency: "USD",
      provider: "stripe",
      playerEmail: "player@example.com",
    });

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Dispute Lost"));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Sunset Pass remains revoked"));
  });
});
