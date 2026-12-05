import jwt from "jsonwebtoken";
import { randomBytes } from "crypto";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-in-production";
const MAGIC_LINK_EXPIRY_HOURS = 1;
const SESSION_EXPIRY_DAYS = 30;

export interface SessionPayload {
  playerId: string;
  email: string;
}

export interface EntitlementToken {
  playerId: string;
  cosmetics: string[];
  badge: boolean;
  exp: number;
}

// Generate a magic link token (random, stored in DB)
export function generateMagicLinkToken(): string {
  return randomBytes(32).toString("hex");
}

// Get magic link expiry timestamp
export function getMagicLinkExpiry(): Date {
  const expiry = new Date();
  expiry.setHours(expiry.getHours() + MAGIC_LINK_EXPIRY_HOURS);
  return expiry;
}

// Create a JWT session token (httpOnly cookie)
export function createSessionToken(playerId: string, email: string): string {
  const payload: SessionPayload = { playerId, email };
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: `${SESSION_EXPIRY_DAYS}d`,
  });
}

// Verify and decode a JWT session token
export function verifySessionToken(token: string): SessionPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as SessionPayload;
  } catch {
    return null;
  }
}

// Create a short-lived entitlement token for WebSocket join
// (sent from client to server on join; server validates cosmetics)
export function createEntitlementToken(
  playerId: string,
  cosmetics: string[],
  badge: boolean,
): string {
  const payload: EntitlementToken = {
    playerId,
    cosmetics,
    badge,
    exp: Math.floor(Date.now() / 1000) + 300, // 5 minutes
  };
  return jwt.sign(payload, JWT_SECRET);
}

// Verify and decode an entitlement token
export function verifyEntitlementToken(token: string): EntitlementToken | null {
  try {
    return jwt.verify(token, JWT_SECRET) as EntitlementToken;
  } catch {
    return null;
  }
}
