import { db } from "@/db";
import { analyticsEvents, pageviews } from "@/db/schema";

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

function getDeviceType(userAgent: string | null): string {
  if (!userAgent) return "unknown";
  const ua = userAgent.toLowerCase();
  if (ua.includes("mobile") || ua.includes("android") || ua.includes("iphone")) return "mobile";
  if (ua.includes("tablet") || ua.includes("ipad")) return "tablet";
  return "desktop";
}

function isBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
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
  ];
  return botPatterns.some((pattern) => ua.includes(pattern));
}

export async function trackPageview(request: Request) {
  const userAgent = request.headers.get("user-agent");

  // Skip bots
  if (isBot(userAgent)) {
    return;
  }

  const url = new URL(request.url);
  const path = url.pathname;
  const referrer = request.headers.get("referer");
  const referrerHost = referrer ? new URL(referrer).hostname : null;
  
  // Extract UTM parameters
  const utmSource = url.searchParams.get("utm_source");
  const utmMedium = url.searchParams.get("utm_medium");
  const utmCampaign = url.searchParams.get("utm_campaign");

  // Get country from Cloudflare/Railway headers
  const country = request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country") || null;

  // Get device type
  const deviceType = getDeviceType(userAgent);

  // Get visitor hash
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip");
  const date = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  const visitorHash = await getVisitorHash(ip, userAgent, date);

  try {
    await db.insert(pageviews).values({
      path,
      referrerHost,
      utmSource,
      utmMedium,
      utmCampaign,
      country,
      deviceType,
      visitorHash,
    });
  } catch (error) {
    // Non-blocking: log with full error details
    console.error("Analytics pageview insert error:", error);
    if (error instanceof Error) {
      console.error("Error cause:", error.cause);
      console.error("Error stack:", error.stack);
    }
  }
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
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip");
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
