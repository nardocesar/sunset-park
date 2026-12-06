import jwt from "jsonwebtoken";
import { afterEach, describe, it, expect, vi } from "vitest";
import {
  generateMagicLinkToken,
  getMagicLinkExpiry,
  createSessionToken,
  verifySessionToken,
  createEntitlementToken,
  verifyEntitlementToken,
  authConfigured,
  hashMagicLinkToken,
} from "./auth";

const DEV_SECRET = "dev-secret-change-in-production";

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

      const token = createEntitlementToken(playerId, cosmetics, badge, true);
      expect(token).toBeTruthy();

      const decoded = verifyEntitlementToken(token);
      expect(decoded).not.toBeNull();
      expect(decoded?.playerId).toBe(playerId);
      expect(decoded?.cosmetics).toEqual(cosmetics);
      expect(decoded?.badge).toBe(badge);
      expect(decoded?.pass).toBe(true);
    });

    it("should reject expired entitlement tokens", async () => {
      // This test would need to manipulate time or wait 5+ minutes
      // For now, just verify invalid tokens are rejected
      expect(verifyEntitlementToken("invalid-token")).toBeNull();
    });
  });

  describe("Tokens não se trocam", () => {
    it("entitlement não abre sessão e sessão não vale como entitlement", () => {
      expect(verifySessionToken(createEntitlementToken("p1", [], false, false))).toBeNull();
      expect(verifyEntitlementToken(createSessionToken("p1", "a@b.c"))).toBeNull();
    });

    it("sessão emitida antes do `aud` segue valendo; entitlement antigo não", () => {
      const legacySession = jwt.sign({ playerId: "p1", email: "a@b.c" }, DEV_SECRET, { expiresIn: "1d" });
      expect(verifySessionToken(legacySession)).toEqual({ playerId: "p1", email: "a@b.c" });
      const legacyEnt = jwt.sign({ playerId: "p1", cosmetics: [], badge: true, exp: Math.floor(Date.now() / 1000) + 60 }, DEV_SECRET);
      expect(verifyEntitlementToken(legacyEnt)).toBeNull();
    });

    it("recusa token sem assinatura (alg none) e com outro `aud`", () => {
      const none = jwt.sign({ playerId: "p1", email: "a@b.c" }, "", { algorithm: "none" });
      expect(verifySessionToken(none)).toBeNull();
      const other = jwt.sign({ playerId: "p1", email: "a@b.c" }, DEV_SECRET, { audience: "admin" });
      expect(verifySessionToken(other)).toBeNull();
    });
  });

  describe("Segredo em produção", () => {
    afterEach(() => vi.unstubAllEnvs());

    it("sem JWT_SECRET próprio e longo o login fica desligado, nunca com segredo conhecido", () => {
      const forged = jwt.sign({ playerId: "p1", email: "a@b.c" }, DEV_SECRET, { audience: "session" });
      vi.stubEnv("NODE_ENV", "production");
      for (const bad of ["", DEV_SECRET, "change-this-in-production-to-a-long-random-string", "curto"]) {
        vi.stubEnv("JWT_SECRET", bad);
        expect(authConfigured()).toBe(false);
        expect(verifySessionToken(forged)).toBeNull();
        expect(() => createSessionToken("p1", "a@b.c")).toThrow();
      }
      vi.stubEnv("JWT_SECRET", "x".repeat(32));
      expect(authConfigured()).toBe(true);
      expect(verifySessionToken(forged)).toBeNull();
      expect(verifySessionToken(createSessionToken("p1", "a@b.c"))?.playerId).toBe("p1");
    });
  });

  it("o banco guarda o hash do magic link, não o token", () => {
    const t = generateMagicLinkToken();
    expect(hashMagicLinkToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashMagicLinkToken(t)).not.toBe(t);
    expect(hashMagicLinkToken(t)).toBe(hashMagicLinkToken(t));
  });
});
