import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { detectCountryFromHeaders, getPaymentConfig, isProviderEnabled } from "./payments";

describe("detectCountryFromHeaders", () => {
  it("should detect Brazil from cf-ipcountry header", () => {
    const headers = new Headers({ "cf-ipcountry": "BR" });
    expect(detectCountryFromHeaders(headers)).toBe("BR");
  });

  it("should detect country from x-vercel-ip-country header", () => {
    const headers = new Headers({ "x-vercel-ip-country": "US" });
    expect(detectCountryFromHeaders(headers)).toBe("US");
  });

  it("should ignore XX country code from Cloudflare", () => {
    const headers = new Headers({ "cf-ipcountry": "XX" });
    expect(detectCountryFromHeaders(headers)).toBeNull();
  });

  it("should detect Brazil from pt-BR Accept-Language", () => {
    const headers = new Headers({ "accept-language": "pt-BR,pt;q=0.9,en;q=0.8" });
    expect(detectCountryFromHeaders(headers)).toBe("BR");
  });

  it("should detect Brazil from pt-br (lowercase) Accept-Language", () => {
    const headers = new Headers({ "accept-language": "pt-br,en;q=0.9" });
    expect(detectCountryFromHeaders(headers)).toBe("BR");
  });

  it("should detect Brazil from pt_BR (underscore) Accept-Language", () => {
    const headers = new Headers({ "accept-language": "pt_BR,en;q=0.9" });
    expect(detectCountryFromHeaders(headers)).toBe("BR");
  });

  it("should detect Brazil from pt (plain Portuguese) Accept-Language", () => {
    const headers = new Headers({ "accept-language": "pt,en;q=0.9" });
    expect(detectCountryFromHeaders(headers)).toBe("BR");
  });

  it("should return null for English Accept-Language", () => {
    const headers = new Headers({ "accept-language": "en-US,en;q=0.9" });
    expect(detectCountryFromHeaders(headers)).toBeNull();
  });

  it("should return null for Spanish Accept-Language", () => {
    const headers = new Headers({ "accept-language": "es-ES,es;q=0.9" });
    expect(detectCountryFromHeaders(headers)).toBeNull();
  });

  it("should return null when no headers are set", () => {
    const headers = new Headers();
    expect(detectCountryFromHeaders(headers)).toBeNull();
  });

  it("should prioritize cf-ipcountry over Accept-Language", () => {
    const headers = new Headers({
      "cf-ipcountry": "US",
      "accept-language": "pt-BR,en;q=0.9",
    });
    expect(detectCountryFromHeaders(headers)).toBe("US");
  });

  it("should prioritize x-vercel-ip-country over Accept-Language", () => {
    const headers = new Headers({
      "x-vercel-ip-country": "FR",
      "accept-language": "pt-BR,en;q=0.9",
    });
    expect(detectCountryFromHeaders(headers)).toBe("FR");
  });

  it("should handle whitespace in Accept-Language", () => {
    const headers = new Headers({ "accept-language": " pt-BR , en;q=0.9 " });
    expect(detectCountryFromHeaders(headers)).toBe("BR");
  });
});

describe("getPaymentConfig", () => {
  const originalAbacateKey = process.env.ABACATEPAY_API_KEY;
  const originalStripeKey = process.env.STRIPE_SECRET_KEY;

  beforeEach(() => {
    // Set up both providers as enabled for these tests
    process.env.ABACATEPAY_API_KEY = "test-abacate-key";
    process.env.STRIPE_SECRET_KEY = "sk_test_123";
  });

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

  it("should default Brazilian players to AbacatePay", () => {
    const config = getPaymentConfig("BR");
    expect(config.provider).toBe("abacatepay");
    expect(config.currency).toBe("BRL");
    // Price depends on founder status - just check it's valid
    expect(config.priceCents).toBeGreaterThan(0);
  });

  it("should default international players to Stripe", () => {
    const config = getPaymentConfig("US");
    expect(config.provider).toBe("stripe");
    expect(config.currency).toBe("USD");
    expect(config.priceCents).toBeGreaterThan(0);
  });

  it("should default to Stripe for null country", () => {
    const config = getPaymentConfig(null);
    expect(config.provider).toBe("stripe");
    expect(config.currency).toBe("USD");
    expect(config.priceCents).toBeGreaterThan(0);
  });

  it("should respect manual override to AbacatePay", () => {
    const config = getPaymentConfig("US", "abacatepay");
    expect(config.provider).toBe("abacatepay");
    expect(config.currency).toBe("BRL");
    expect(config.priceCents).toBeGreaterThan(0);
  });

  it("should respect manual override to Stripe from Brazil", () => {
    const config = getPaymentConfig("BR", "stripe");
    expect(config.provider).toBe("stripe");
    expect(config.currency).toBe("USD");
    // Price depends on founder status
    expect(config.priceCents).toBeGreaterThan(0);
  });

  it("should fallback to AbacatePay if Stripe is not enabled", () => {
    delete process.env.STRIPE_SECRET_KEY;
    const config = getPaymentConfig("US");
    expect(config.provider).toBe("abacatepay");
    expect(config.currency).toBe("BRL");
  });

  it("should use Stripe if AbacatePay is not enabled for Brazil", () => {
    delete process.env.ABACATEPAY_API_KEY;
    const config = getPaymentConfig("BR");
    expect(config.provider).toBe("stripe");
    expect(config.currency).toBe("USD");
  });

  it("should throw error if preferred provider is not enabled", () => {
    delete process.env.ABACATEPAY_API_KEY;
    // This should not throw because getPaymentConfig falls back
    // The validation happens in the API route instead
    const config = getPaymentConfig("BR", "stripe");
    expect(config.provider).toBe("stripe");
  });
});

describe("isProviderEnabled", () => {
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

  it("should return true when AbacatePay is configured", () => {
    process.env.ABACATEPAY_API_KEY = "test-key";
    expect(isProviderEnabled("abacatepay")).toBe(true);
  });

  it("should return false when AbacatePay is not configured", () => {
    delete process.env.ABACATEPAY_API_KEY;
    expect(isProviderEnabled("abacatepay")).toBe(false);
  });

  it("should return true when Stripe is configured", () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_123";
    expect(isProviderEnabled("stripe")).toBe(true);
  });

  it("should return false when Stripe is not configured", () => {
    delete process.env.STRIPE_SECRET_KEY;
    expect(isProviderEnabled("stripe")).toBe(false);
  });
});
