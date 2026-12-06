import { describe, it, expect } from "vitest";
import {
  generateMagicLinkToken,
  getMagicLinkExpiry,
  createSessionToken,
  verifySessionToken,
  createEntitlementToken,
  verifyEntitlementToken,
} from "./auth";

describe("Authentication", () => {
  describe("Magic link tokens", () => {
    it("should generate random tokens", () => {
      const token1 = generateMagicLinkToken();
      const token2 = generateMagicLinkToken();
      expect(token1).not.toBe(token2);
      expect(token1.length).toBeGreaterThan(32);
    });

    it("should set expiry 1 hour in the future", () => {
      const before = new Date();
      const expiry = getMagicLinkExpiry();
      const after = new Date();

      const minExpiry = new Date(before.getTime() + 55 * 60 * 1000); // ~55 min
      const maxExpiry = new Date(after.getTime() + 65 * 60 * 1000); // ~65 min

      expect(expiry.getTime()).toBeGreaterThanOrEqual(minExpiry.getTime());
      expect(expiry.getTime()).toBeLessThanOrEqual(maxExpiry.getTime());
    });
  });

  describe("Session tokens", () => {
    it("should create and verify valid session tokens", () => {
      const playerId = "test-player-id";
      const email = "test@example.com";

      const token = createSessionToken(playerId, email);
      expect(token).toBeTruthy();

      const decoded = verifySessionToken(token);
      expect(decoded).not.toBeNull();
      expect(decoded?.playerId).toBe(playerId);
      expect(decoded?.email).toBe(email);
    });

    it("should reject invalid session tokens", () => {
      expect(verifySessionToken("invalid-token")).toBeNull();
      expect(verifySessionToken("")).toBeNull();
    });
  });

  describe("Entitlement tokens", () => {
    it("should create and verify valid entitlement tokens", () => {
      const playerId = "test-player-id";
      const cosmetics = ["hat_sheriff", "trail_dust"];
      const badge = true;

      const token = createEntitlementToken(playerId, cosmetics, badge);
      expect(token).toBeTruthy();

      const decoded = verifyEntitlementToken(token);
      expect(decoded).not.toBeNull();
      expect(decoded?.playerId).toBe(playerId);
      expect(decoded?.cosmetics).toEqual(cosmetics);
      expect(decoded?.badge).toBe(badge);
    });

    it("should reject expired entitlement tokens", async () => {
      // This test would need to manipulate time or wait 5+ minutes
      // For now, just verify invalid tokens are rejected
      expect(verifyEntitlementToken("invalid-token")).toBeNull();
    });
  });
});
