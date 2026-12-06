import { describe, it, expect, afterEach } from "vitest";
import { paymentsEnabled, isProviderEnabled, getPrice, PRICING } from "./payments";

describe("Payment integration", () => {
  const originalAbacateKey = process.env.ABACATEPAY_API_KEY;
  const originalStripeKey = process.env.STRIPE_SECRET_KEY;

  afterEach(() => {
    if (originalAbacateKey) {
      process.env.ABACATEPAY_API_KEY = originalAbacateKey;
    } else {
      delete process.env.ABACATEPAY_API_KEY;
    }
    if (originalStripeKey) {
      process.env.STRIPE_SECRET_KEY = originalStripeKey;
    } else {
      delete process.env.STRIPE_SECRET_KEY;
    }
  });

  it("should detect when all payments are disabled", () => {
    delete process.env.ABACATEPAY_API_KEY;
    delete process.env.STRIPE_SECRET_KEY;
    expect(paymentsEnabled()).toBe(false);
  });

  it("should detect when AbacatePay is enabled", () => {
    process.env.ABACATEPAY_API_KEY = "test-key";
    delete process.env.STRIPE_SECRET_KEY;
    expect(isProviderEnabled("abacatepay")).toBe(true);
    expect(paymentsEnabled()).toBe(true);
  });

  it("should detect when Stripe is enabled", () => {
    delete process.env.ABACATEPAY_API_KEY;
    process.env.STRIPE_SECRET_KEY = "sk_test_123";
    expect(isProviderEnabled("stripe")).toBe(true);
    expect(paymentsEnabled()).toBe(true);
  });

  it("should have correct Sunset Pass prices", () => {
    expect(PRICING.sunset_pass.BRL).toBe(990); // R$ 9.90
    expect(PRICING.sunset_pass.USD).toBe(499); // US$ 4.99
  });

  it("should get price for a product", () => {
    expect(getPrice("sunset_pass", "BRL")).toBe(990);
    expect(getPrice("sunset_pass", "USD")).toBe(499);
  });
});
