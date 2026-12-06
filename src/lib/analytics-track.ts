import { db } from "@/db";
import { pageviews } from "@/db/schema";
import { createHash } from "node:crypto";

function getAnalyticsSalt(): string {
  return process.env.ANALYTICS_SALT || process.env.JWT_SECRET || "sunset-park-fallback";
}

function getVisitorHash(ip: string | null, userAgent: string | null, date: string): string {
  const salt = getAnalyticsSalt();
  const data = `${ip || "unknown"}:${userAgent || "unknown"}:${date}:${salt}`;
  return createHash("sha256").update(data).digest("hex").slice(0, 16);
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

const MAX_PATH = 512;
const MAX_FIELD = 128;

function hostOf(referrer: string | null): string | null {
  if (!referrer) return null;
  try {
    return new URL(referrer).hostname || null;
  } catch {
    return null;
  }
}

export interface TrackPageviewParams {
  path: string;
  referrer: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  userAgent: string | null;
  ip: string | null;
  country: string | null;
}

export async function trackPageview(params: TrackPageviewParams): Promise<void> {
  const { path, referrer, utmSource, utmMedium, utmCampaign, userAgent, ip, country } = params;

  if (isBot(userAgent)) {
    return;
  }

  const referrerHost = hostOf(referrer);
  const deviceType = getDeviceType(userAgent);
  const date = new Date().toISOString().split("T")[0];
  const visitorHash = getVisitorHash(ip, userAgent, date);

  // cada campo vem de URL ou cabeçalho controlados pelo visitante: cortados antes do banco
  await db.insert(pageviews).values({
    path: path.slice(0, MAX_PATH),
    referrerHost: referrerHost?.slice(0, MAX_FIELD) ?? null,
    utmSource: utmSource?.slice(0, MAX_FIELD) ?? null,
    utmMedium: utmMedium?.slice(0, MAX_FIELD) ?? null,
    utmCampaign: utmCampaign?.slice(0, MAX_FIELD) ?? null,
    country: country?.slice(0, 8) ?? null,
    deviceType,
    visitorHash,
  });
}
