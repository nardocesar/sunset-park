import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { pageviews } from "@/db/schema";

function getAnalyticsSalt(): string {
  return process.env.ANALYTICS_SALT || process.env.JWT_SECRET || "sunset-park-fallback";
}

async function getVisitorHash(ip: string | null, userAgent: string | null, date: string): Promise<string> {
  // Use Node.js crypto (not edge-compatible Web Crypto)
  const { createHash } = await import("node:crypto");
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

export async function POST(request: NextRequest) {
  try {
    const userAgent = request.headers.get("user-agent");

    // Skip bots
    if (isBot(userAgent)) {
      return NextResponse.json({ skipped: "bot" }, { status: 200 });
    }

    const body = await request.json();
    const { path, referrer, utmSource, utmMedium, utmCampaign } = body;

    const referrerHost = referrer ? new URL(referrer).hostname : null;
    const country = request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country") || null;
    const deviceType = getDeviceType(userAgent);
    
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip");
    const date = new Date().toISOString().split("T")[0];
    const visitorHash = await getVisitorHash(ip, userAgent, date);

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

    return NextResponse.json({ tracked: true }, { status: 200 });
  } catch (error) {
    console.error("Analytics pageview insert error:", error);
    if (error instanceof Error) {
      console.error("Error cause:", error.cause);
      console.error("Error stack:", error.stack);
    }
    return NextResponse.json({ error: "Failed to track" }, { status: 500 });
  }
}
