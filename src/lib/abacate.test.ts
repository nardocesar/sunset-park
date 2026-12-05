import { describe, it, expect, afterEach } from "vitest";
import { paymentsEnabled, SUNSET_PASS_PRICE_CENTS } from "./abacate";

describe("Abacate Pay integration", () => {
  const originalEnv = process.env.ABACATEPAY_API_KEY;

  afterEach(() => {
    if (originalEnv) {
      process.env.ABACATEPAY_API_KEY = originalEnv;
    } else {
      delete process.env.ABACATEPAY_API_KEY;
    }
  });

  it("should detect when payments are disabled", () => {
    delete process.env.ABACATEPAY_API_KEY;
    expect(paymentsEnabled()).toBe(false);
  });

  it("should detect when payments are enabled", () => {
    process.env.ABACATEPAY_API_KEY = "test-key";
    expect(paymentsEnabled()).toBe(true);
  });

  it("should have correct Sunset Pass price", () => {
    expect(SUNSET_PASS_PRICE_CENTS).toBe(990); // R$ 9.90
  });
});
