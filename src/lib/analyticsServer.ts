/**
 * Server-side analytics tracking for Node.js runtime (server.ts, not edge/middleware).
 * This uses Node crypto for performance and doesn't need edge-compatible Web Crypto.
 */
import { createHash } from "node:crypto";
import { db } from "@/db";
import { analyticsEvents } from "@/db/schema";

function getAnalyticsSalt(): string {
  // Fall back to JWT_SECRET if ANALYTICS_SALT is not set
  return process.env.ANALYTICS_SALT || process.env.JWT_SECRET || "sunset-park-fallback";
}

function getVisitorHashSync(ip: string | null, userAgent: string | null, date: string): string {
  // Daily-rotating anonymous hash that doesn't store raw IPs
  const salt = getAnalyticsSalt();
  const data = `${ip || "unknown"}:${userAgent || "unknown"}:${date}:${salt}`;
  return createHash("sha256").update(data).digest("hex").slice(0, 16);
}

/**
 * Track an event server-side (non-blocking, fire-and-forget).
 * Use this in server.ts, not in edge functions or middleware.
 */
export function trackServerEvent(
  eventName: string,
  metadata?: Record<string, unknown>,
  visitorInfo?: { ip?: string | null; userAgent?: string | null },
) {
  // Fire and forget - don't await
  (async () => {
    try {
      let visitorHash: string | null = null;
      
      if (visitorInfo) {
        const date = new Date().toISOString().split("T")[0];
        visitorHash = getVisitorHashSync(visitorInfo.ip || null, visitorInfo.userAgent || null, date);
      }

      await db.insert(analyticsEvents).values({
        eventName,
        visitorHash,
        metadata: metadata || null,
      });
    } catch (error) {
      // Non-blocking: log but don't throw
      console.error("Server analytics error:", error);
    }
  })();
}
