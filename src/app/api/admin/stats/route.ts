import { NextRequest, NextResponse } from "next/server";
import { sql, gte, and, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { analyticsEvents, pageviews } from "@/db/schema";
import { safeEqual } from "@/lib/requestGuard";

function authorize(request: NextRequest): { authorized: boolean; configured: boolean } {
  const adminToken = process.env.ADMIN_STATS_TOKEN;
  if (!adminToken) {
    return { authorized: false, configured: false };
  }

  // Só pelo cabeçalho: token na URL fica em log de proxy e no histórico do navegador
  const header = request.headers.get("authorization");
  const headerToken = header?.startsWith("Bearer ") ? header.slice(7) : null;

  const authorized = safeEqual(headerToken, adminToken);
  return { authorized, configured: true };
}

export async function GET(request: NextRequest) {
  const auth = authorize(request);
  
  if (!auth.configured) {
    return NextResponse.json({ 
      error: "Analytics stats endpoint not configured. Set ADMIN_STATS_TOKEN environment variable." 
    }, { status: 503 });
  }
  
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Daily unique visitors
    const dailyVisitors = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${pageviews.visitorHash})` })
      .from(pageviews)
      .where(gte(pageviews.createdAt, oneDayAgo));

    // 7-day unique visitors
    const weeklyVisitors = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${pageviews.visitorHash})` })
      .from(pageviews)
      .where(gte(pageviews.createdAt, sevenDaysAgo));

    // 30-day unique visitors
    const monthlyVisitors = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${pageviews.visitorHash})` })
      .from(pageviews)
      .where(gte(pageviews.createdAt, thirtyDaysAgo));

    // Daily pageviews
    const dailyPageviews = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(pageviews)
      .where(gte(pageviews.createdAt, oneDayAgo));

    // 7-day pageviews
    const weeklyPageviews = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(pageviews)
      .where(gte(pageviews.createdAt, sevenDaysAgo));

    // 30-day pageviews
    const monthlyPageviews = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(pageviews)
      .where(gte(pageviews.createdAt, thirtyDaysAgo));

    // Top referrers (last 30 days)
    const topReferrers = await db
      .select({
        referrer: pageviews.referrerHost,
        count: sql<number>`COUNT(*)`,
      })
      .from(pageviews)
      .where(and(gte(pageviews.createdAt, thirtyDaysAgo), isNotNull(pageviews.referrerHost)))
      .groupBy(pageviews.referrerHost)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(10);

    // Top UTM sources (last 30 days)
    const topUtmSources = await db
      .select({
        source: pageviews.utmSource,
        medium: pageviews.utmMedium,
        campaign: pageviews.utmCampaign,
        count: sql<number>`COUNT(*)`,
      })
      .from(pageviews)
      .where(and(gte(pageviews.createdAt, thirtyDaysAgo), isNotNull(pageviews.utmSource)))
      .groupBy(pageviews.utmSource, pageviews.utmMedium, pageviews.utmCampaign)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(10);

    // Event counts (last 30 days)
    const eventCounts = await db
      .select({
        event: analyticsEvents.eventName,
        count: sql<number>`COUNT(*)`,
      })
      .from(analyticsEvents)
      .where(gte(analyticsEvents.createdAt, thirtyDaysAgo))
      .groupBy(analyticsEvents.eventName)
      .orderBy(sql`COUNT(*) DESC`);

    // Funnel analysis (last 30 days)
    const funnelEvents = ["room_created", "room_joined", "level_started", "level_cleared", "pass_clicked", "checkout_started", "pass_paid"];
    const funnelCounts: Record<string, number> = {};
    
    for (const event of funnelEvents) {
      const result = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(analyticsEvents)
        .where(and(gte(analyticsEvents.createdAt, thirtyDaysAgo), sql`${analyticsEvents.eventName} = ${event}`));
      funnelCounts[event] = Number(result[0]?.count || 0);
    }

    // Room stats (7d) from server events
    const roomsCreated = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${analyticsEvents.metadata}->>'code')` })
      .from(analyticsEvents)
      .where(and(
        sql`${analyticsEvents.eventName} = 'room_created'`,
        gte(analyticsEvents.createdAt, sevenDaysAgo)
      ));

    const roomsStarted = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${analyticsEvents.metadata}->>'code')` })
      .from(analyticsEvents)
      .where(and(
        sql`${analyticsEvents.eventName} = 'room_started'`,
        gte(analyticsEvents.createdAt, sevenDaysAgo)
      ));

    const roomsWithAClear = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${analyticsEvents.metadata}->>'code')` })
      .from(analyticsEvents)
      .where(and(
        sql`${analyticsEvents.eventName} = 'level_cleared'`,
        gte(analyticsEvents.createdAt, sevenDaysAgo)
      ));

    // Server-side path breakdown: all pageviews (includes bots), top 20
    const dailyServerPathStats = await db
      .select({
        path: pageviews.path,
        pageviews: sql<number>`COUNT(*)`,
        uniques: sql<number>`COUNT(DISTINCT ${pageviews.visitorHash})`,
      })
      .from(pageviews)
      .where(gte(pageviews.createdAt, oneDayAgo))
      .groupBy(pageviews.path)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(20);

    const weeklyServerPathStats = await db
      .select({
        path: pageviews.path,
        pageviews: sql<number>`COUNT(*)`,
        uniques: sql<number>`COUNT(DISTINCT ${pageviews.visitorHash})`,
      })
      .from(pageviews)
      .where(gte(pageviews.createdAt, sevenDaysAgo))
      .groupBy(pageviews.path)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(20);

    const monthlyServerPathStats = await db
      .select({
        path: pageviews.path,
        pageviews: sql<number>`COUNT(*)`,
        uniques: sql<number>`COUNT(DISTINCT ${pageviews.visitorHash})`,
      })
      .from(pageviews)
      .where(gte(pageviews.createdAt, thirtyDaysAgo))
      .groupBy(pageviews.path)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(20);

    // Human path breakdown: page_view events (JS-executing visitors only), top 20
    const dailyHumanPathStats = await db
      .select({
        path: sql<string>`${analyticsEvents.metadata}->>'path'`,
        pageviews: sql<number>`COUNT(*)`,
        uniques: sql<number>`COUNT(DISTINCT ${analyticsEvents.visitorHash})`,
      })
      .from(analyticsEvents)
      .where(and(
        gte(analyticsEvents.createdAt, oneDayAgo),
        sql`${analyticsEvents.eventName} = 'page_view'`,
        isNotNull(analyticsEvents.visitorHash),
        sql`${analyticsEvents.metadata}->>'path' IS NOT NULL`
      ))
      .groupBy(sql`${analyticsEvents.metadata}->>'path'`)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(20);

    const weeklyHumanPathStats = await db
      .select({
        path: sql<string>`${analyticsEvents.metadata}->>'path'`,
        pageviews: sql<number>`COUNT(*)`,
        uniques: sql<number>`COUNT(DISTINCT ${analyticsEvents.visitorHash})`,
      })
      .from(analyticsEvents)
      .where(and(
        gte(analyticsEvents.createdAt, sevenDaysAgo),
        sql`${analyticsEvents.eventName} = 'page_view'`,
        isNotNull(analyticsEvents.visitorHash),
        sql`${analyticsEvents.metadata}->>'path' IS NOT NULL`
      ))
      .groupBy(sql`${analyticsEvents.metadata}->>'path'`)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(20);

    const monthlyHumanPathStats = await db
      .select({
        path: sql<string>`${analyticsEvents.metadata}->>'path'`,
        pageviews: sql<number>`COUNT(*)`,
        uniques: sql<number>`COUNT(DISTINCT ${analyticsEvents.visitorHash})`,
      })
      .from(analyticsEvents)
      .where(and(
        gte(analyticsEvents.createdAt, thirtyDaysAgo),
        sql`${analyticsEvents.eventName} = 'page_view'`,
        isNotNull(analyticsEvents.visitorHash),
        sql`${analyticsEvents.metadata}->>'path' IS NOT NULL`
      ))
      .groupBy(sql`${analyticsEvents.metadata}->>'path'`)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(20);

    // Likely human visitors: those who executed client JS (fired page_view event)
    // This filters out bots and prefetch requests that don't execute JavaScript
    const dailyHumanVisitors = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${analyticsEvents.visitorHash})` })
      .from(analyticsEvents)
      .where(and(
        gte(analyticsEvents.createdAt, oneDayAgo),
        sql`${analyticsEvents.eventName} = 'page_view'`,
        isNotNull(analyticsEvents.visitorHash)
      ));

    const weeklyHumanVisitors = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${analyticsEvents.visitorHash})` })
      .from(analyticsEvents)
      .where(and(
        gte(analyticsEvents.createdAt, sevenDaysAgo),
        sql`${analyticsEvents.eventName} = 'page_view'`,
        isNotNull(analyticsEvents.visitorHash)
      ));

    const monthlyHumanVisitors = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${analyticsEvents.visitorHash})` })
      .from(analyticsEvents)
      .where(and(
        gte(analyticsEvents.createdAt, thirtyDaysAgo),
        sql`${analyticsEvents.eventName} = 'page_view'`,
        isNotNull(analyticsEvents.visitorHash)
      ));

    return NextResponse.json({
      period: {
        daily: { from: oneDayAgo.toISOString(), to: now.toISOString() },
        weekly: { from: sevenDaysAgo.toISOString(), to: now.toISOString() },
        monthly: { from: thirtyDaysAgo.toISOString(), to: now.toISOString() },
      },
      visitors: {
        daily: Number(dailyVisitors[0]?.count || 0),
        weekly: Number(weeklyVisitors[0]?.count || 0),
        monthly: Number(monthlyVisitors[0]?.count || 0),
      },
      pageviews: {
        daily: Number(dailyPageviews[0]?.count || 0),
        weekly: Number(weeklyPageviews[0]?.count || 0),
        monthly: Number(monthlyPageviews[0]?.count || 0),
      },
      humanVisitors: {
        daily: Number(dailyHumanVisitors[0]?.count || 0),
        weekly: Number(weeklyHumanVisitors[0]?.count || 0),
        monthly: Number(monthlyHumanVisitors[0]?.count || 0),
      },
      byPath: {
        server: {
          daily: dailyServerPathStats.map((p) => ({
            path: p.path,
            pageviews: Number(p.pageviews),
            uniques: Number(p.uniques),
          })),
          weekly: weeklyServerPathStats.map((p) => ({
            path: p.path,
            pageviews: Number(p.pageviews),
            uniques: Number(p.uniques),
          })),
          monthly: monthlyServerPathStats.map((p) => ({
            path: p.path,
            pageviews: Number(p.pageviews),
            uniques: Number(p.uniques),
          })),
        },
        human: {
          daily: dailyHumanPathStats.map((p) => ({
            path: p.path,
            pageviews: Number(p.pageviews),
            uniques: Number(p.uniques),
          })),
          weekly: weeklyHumanPathStats.map((p) => ({
            path: p.path,
            pageviews: Number(p.pageviews),
            uniques: Number(p.uniques),
          })),
          monthly: monthlyHumanPathStats.map((p) => ({
            path: p.path,
            pageviews: Number(p.pageviews),
            uniques: Number(p.uniques),
          })),
        },
      },
      topReferrers: topReferrers.map((r) => ({
        referrer: r.referrer,
        count: Number(r.count),
      })),
      topUtmSources: topUtmSources.map((u) => ({
        source: u.source,
        medium: u.medium,
        campaign: u.campaign,
        count: Number(u.count),
      })),
      events: eventCounts.map((e) => ({
        event: e.event,
        count: Number(e.count),
      })),
      funnel: funnelCounts,
      rooms: {
        "7d": {
          created: Number(roomsCreated[0]?.count ?? 0),
          started: Number(roomsStarted[0]?.count ?? 0),
          withAClear: Number(roomsWithAClear[0]?.count ?? 0),
        },
      },
    });
  } catch (error) {
    console.error("Stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
