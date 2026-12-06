import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "crypto";

const DEV_SECRET = "dev-secret-change-in-production";
/** Valores que já estiveram no repositório público: nunca valem em produção. */
const KNOWN_SECRETS = new Set([DEV_SECRET, "change-this-in-production-to-a-long-random-string"]);
const MIN_SECRET_LENGTH = 32;
const MAGIC_LINK_EXPIRY_HOURS = 1;
const SESSION_EXPIRY_DAYS = 30;
const ALG = "HS256" as const;
/** Cada token diz para que serve: um de entitlement não abre sessão, nem o contrário. */
const AUD_SESSION = "session";
const AUD_ENTITLEMENT = "entitlement";

export interface SessionPayload {
  playerId: string;
  email: string;
}

export interface EntitlementToken {
  playerId: string;
  cosmetics: string[];
  badge: boolean;
  /** Tem o Sunset Pass pago (libera sala com nome). */
  pass: boolean;
  exp: number;
}

/**
 * Segredo dos JWTs. Em produção só vale um JWT_SECRET próprio e longo: sem ele não há
 * segredo nenhum (login desligado), nunca um valor conhecido que deixaria forjar sessões.
 */
function secret(env: NodeJS.ProcessEnv = process.env): string | null {
  const s = env.JWT_SECRET;
  if (env.NODE_ENV !== "production") return s || DEV_SECRET;
  return s && !KNOWN_SECRETS.has(s) && s.length >= MIN_SECRET_LENGTH ? s : null;
}

export function authConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return secret(env) !== null;
}

function requireSecret(): string {
  const s = secret();
  if (!s) throw new Error("JWT_SECRET não configurado");
  return s;
}

function verify(token: string, audience?: string): jwt.JwtPayload | null {
  const s = secret();
  if (!s) return null;
  try {
    const p = jwt.verify(token, s, { algorithms: [ALG], ...(audience && { audience }) });
    return typeof p === "object" ? p : null;
  } catch {
    return null;
  }
}

// Generate a magic link token (random; only its hash is stored in DB)
export function generateMagicLinkToken(): string {
  return randomBytes(32).toString("hex");
}

/** O banco guarda só o hash: quem lê a tabela não consegue entrar com os links pendentes. */
export function hashMagicLinkToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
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
  return jwt.sign(payload, requireSecret(), {
    algorithm: ALG,
    audience: AUD_SESSION,
    expiresIn: `${SESSION_EXPIRY_DAYS}d`,
  });
}

// Verify and decode a JWT session token
export function verifySessionToken(token: string): SessionPayload | null {
  const p = verify(token);
  if (!p || typeof p.playerId !== "string" || typeof p.email !== "string") return null;
  // Sessões emitidas antes do `aud` (até 30 dias) seguem valendo; token de entitlement
  // nunca tem email, então não passa por aqui. Qualquer outro `aud` é recusado.
  if (p.aud !== undefined && p.aud !== AUD_SESSION) return null;
  return { playerId: p.playerId, email: p.email };
}

// Create a short-lived entitlement token for WebSocket join
// (sent from client to server on join; server validates cosmetics)
export function createEntitlementToken(
  playerId: string,
  cosmetics: string[],
  badge: boolean,
  pass: boolean,
): string {
  return jwt.sign({ playerId, cosmetics, badge, pass }, requireSecret(), {
    algorithm: ALG,
    audience: AUD_ENTITLEMENT,
    expiresIn: 300, // 5 minutes
  });
}

// Verify and decode an entitlement token
export function verifyEntitlementToken(token: string): EntitlementToken | null {
  const p = verify(token, AUD_ENTITLEMENT);
  if (
    !p ||
    typeof p.playerId !== "string" ||
    !Array.isArray(p.cosmetics) ||
    !p.cosmetics.every((c: unknown) => typeof c === "string") ||
    typeof p.exp !== "number"
  ) {
    return null;
  }
  return { playerId: p.playerId, cosmetics: p.cosmetics, badge: p.badge === true, pass: p.pass === true, exp: p.exp };
}
