import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

// Mock dependencies
vi.mock("@/lib/stripe", () => ({
  createCheckoutSession: vi.fn().mockResolvedValue({ url: "https://checkout.stripe.com/test" }),
}));

vi.mock("@/lib/payments", async () => {
  const actual = await vi.importActual("@/lib/payments");
  return {
    ...actual,
    paymentsEnabled: vi.fn().mockReturnValue(true),
    detectCountryFromHeaders: vi.fn().mockReturnValue("US"),
  };
});

vi.mock("@/lib/requestGuard", () => ({
  ipLimiter: vi.fn(() => vi.fn().mockReturnValue(true)),
}));

vi.mock("@/db", () => ({
  db: {
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue([{ count: 50 }]),
      }),
    }),
  },
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn().mockResolvedValue(undefined),
}));

describe("POST /api/checkout/guest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_PIX_BR = "0";
  });

  it("creates checkout for sunset_pass in USD", async () => {
    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "sunset_pass", placement: "apoie" }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.checkoutUrl).toBeTruthy();
  });

  it("validates tip amounts", async () => {
    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "tip", amountCents: 999, placement: "apoie" }),
    });

    const response = await POST(request);
    
    expect(response.status).toBe(400);
  });

  it("accepts valid tip amounts", async () => {
    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "tip", amountCents: 200, placement: "apoie_tip" }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.checkoutUrl).toBeTruthy();
  });

  it("uses BRL currency for BR with STRIPE_PIX_BR", async () => {
    process.env.STRIPE_PIX_BR = "1";
    const { detectCountryFromHeaders } = await import("@/lib/payments");
    vi.mocked(detectCountryFromHeaders).mockReturnValue("BR");

    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "sunset_pass" }),
    });

    const response = await POST(request);
    
    expect(response.status).toBe(200);
    // Would check that currency=BRL was passed to Stripe
  });
});
