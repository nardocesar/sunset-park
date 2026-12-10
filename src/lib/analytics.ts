import { db } from "@/db";
import { analyticsEvents } from "@/db/schema";
import { requestIp } from "@/lib/requestGuard";

function getAnalyticsSalt(): string {
  // Fall back to JWT_SECRET if ANALYTICS_SALT is not set
  return process.env.ANALYTICS_SALT || process.env.JWT_SECRET || "sunset-park-fallback";
}

async function getVisitorHash(ip: string | null, userAgent: string | null, date: string): Promise<string> {
  // Daily-rotating anonymous hash that doesn't store raw IPs
  const salt = getAnalyticsSalt();
  const data = `${ip || "unknown"}:${userAgent || "unknown"}:${date}:${salt}`;
  
  // Use Web Crypto API (edge-compatible)
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return hashHex.slice(0, 16);
}

export function isBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  
  // Known bot patterns
  const botPatterns = [
    "bot",
    "crawler",
    "spider",
    "scraper",
    "curl",
    "wget",
    "lighthouse",
    "pagespeed",
    "pingdom",
    "uptimerobot",
    "monitoring",
    "ahrefs",
    "serpstat",
    "semrush",
    "mj12bot",
    "dotbot",
    "blexbot",
    "petalbot",
    "bytespider",
    "yandexbot",
    "bingbot",
    "slurp",
    "duckduckbot",
  ];
  
  if (botPatterns.some((pattern) => ua.includes(pattern))) {
    return true;
  }
  
  // Suspicious old/fake user agents
  if (ua.includes("msie 6.0") || ua.includes("msie 5.5")) {
    return true;
  }
  
  // Fake mobile UAs from cloud scanners (e.g., Tencent with 'iPhone OS 13_2_3')
  if (ua.includes("iphone os 13_2_3")) {
    return true;
  }
  
  return false;
}

const MAX_META_KEYS = 8;
const MAX_META_STRING = 64;

type Meta = Record<string, string | number | boolean>;

/** Metadados que vêm do navegador: pequenos e planos; qualquer outra coisa é descartada. */
export function cleanMetadata(raw: unknown): Meta | undefined {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return undefined;
  const out: Meta = {};
  const allowedKeys = ["placement", "tier", "currency", "lang", "product", "amountCents", "timeMs"];
  for (const [k, v] of Object.entries(raw).slice(0, MAX_META_KEYS)) {
    if (k.length > MAX_META_STRING) continue;
    // Allow any key, but especially placement/tier/currency/lang
    if (typeof v === "string") out[k] = v.slice(0, MAX_META_STRING);
    else if ((typeof v === "number" && Number.isFinite(v)) || typeof v === "boolean") out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export async function trackEvent(
  eventName: string,
  request?: Request,
  metadata?: Record<string, unknown>,
) {
  const userAgent = request?.headers.get("user-agent") || null;

  // Skip bots
  if (isBot(userAgent)) {
    return;
  }

  // Get visitor hash if request is available
  let visitorHash: string | null = null;
  if (request) {
    const ip = requestIp(request.headers);
    const date = new Date().toISOString().split("T")[0];
    visitorHash = await getVisitorHash(ip, userAgent, date);
  }

  try {
    await db.insert(analyticsEvents).values({
      eventName,
      visitorHash,
      metadata: metadata || null,
    });
  } catch (error) {
    // Non-blocking: log with full error details
    console.error("Analytics event insert error:", error);
    if (error instanceof Error) {
      console.error("Error cause:", error.cause);
      console.error("Error stack:", error.stack);
    }
  }
}
