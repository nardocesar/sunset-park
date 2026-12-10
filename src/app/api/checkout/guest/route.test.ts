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

vi.mock("@/lib/session", () => ({
  getPlayerId: vi.fn().mockResolvedValue(null),
}));

describe("POST /api/checkout/guest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_PIX_BR = "0";
  });

  it("creates checkout for sunset_pass in USD", async () => {
    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "sunset_pass", placement: "apoie", method: "card" }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.checkoutUrl).toBeTruthy();
  });

  it("validates tip amounts in USD", async () => {
    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "tip", amountCents: 999, placement: "apoie" }),
    });

    const response = await POST(request);
    
    expect(response.status).toBe(400);
  });

  it("validates tip amounts in BRL", async () => {
    process.env.STRIPE_PIX_BR = "1";
    const { detectCountryFromHeaders } = await import("@/lib/payments");
    vi.mocked(detectCountryFromHeaders).mockReturnValue("BR");

    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "tip", amountCents: 999, placement: "apoie" }),
    });

    const response = await POST(request);
    
    expect(response.status).toBe(400);
  });

  it("accepts valid USD tip amounts", async () => {
    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "tip", amountCents: 200, placement: "apoie_tip", method: "card" }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.checkoutUrl).toBeTruthy();
  });

  it("accepts valid BRL tip amounts", async () => {
    process.env.STRIPE_PIX_BR = "1";
    const { detectCountryFromHeaders } = await import("@/lib/payments");
    vi.mocked(detectCountryFromHeaders).mockReturnValue("BR");

    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "tip", amountCents: 500, placement: "apoie_tip", method: "pix" }),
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
      body: JSON.stringify({ product: "sunset_pass", method: "pix" }),
    });

    const response = await POST(request);
    
    expect(response.status).toBe(200);
  });

  it("uses founder price when below 100 paid", async () => {
    const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
      method: "POST",
      body: JSON.stringify({ product: "sunset_pass", placement: "apoie", method: "card" }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.checkoutUrl).toBeTruthy();
    
    // The createCheckoutSession mock should be called with founder price (399 USD)
    const { createCheckoutSession } = await import("@/lib/stripe");
    expect(createCheckoutSession).toHaveBeenCalledWith(expect.objectContaining({
      amountCents: 399, // Founder price in USD
    }));
  });

  it("enforces rate limit (11th call returns 429)", async () => {
    const { ipLimiter } = await import("@/lib/requestGuard");
    const limiter = vi.fn();
    
    // First 10 calls succeed
    for (let i = 0; i < 10; i++) {
      limiter.mockReturnValueOnce(true);
    }
    // 11th call fails
    limiter.mockReturnValueOnce(false);
    
    vi.mocked(ipLimiter).mockReturnValue(limiter);

    // Make 11 requests
    for (let i = 0; i < 11; i++) {
      const request = new NextRequest("http://localhost:3000/api/checkout/guest", {
        method: "POST",
        body: JSON.stringify({ product: "sunset_pass", placement: "apoie" }),
      });

      const response = await POST(request);
      
      if (i < 10) {
        expect(response.status).toBe(200);
      } else {
        expect(response.status).toBe(429);
      }
    }
  });
});
