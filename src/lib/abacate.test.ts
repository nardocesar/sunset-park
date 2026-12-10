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

  it("should have correct Founder Pack prices", () => {
    expect(PRICING.founder.BRL).toBe(1490); // R$ 14.90
    expect(PRICING.founder.USD).toBe(399);  // US$ 3.99
    expect(PRICING.regular.BRL).toBe(2490); // R$ 24.90
    expect(PRICING.regular.USD).toBe(699);  // US$ 6.99
  });

  it("should get price for a product (founder pricing when < 100 sold)", () => {
    expect(getPrice("sunset_pass", "BRL", 0)).toBe(1490);  // Founder
    expect(getPrice("sunset_pass", "USD", 0)).toBe(399);   // Founder
  });

  it("should get regular price when founder cap reached", () => {
    expect(getPrice("sunset_pass", "BRL", 100)).toBe(2490); // Regular
    expect(getPrice("sunset_pass", "USD", 100)).toBe(699);  // Regular
  });
});
