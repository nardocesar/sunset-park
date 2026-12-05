import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { analyticsEvents, pageviews } from "@/db/schema";

function authorize(request: NextRequest): { authorized: boolean; configured: boolean } {
  const adminToken = process.env.ADMIN_STATS_TOKEN;
  if (!adminToken) {
    return { authorized: false, configured: false };
  }

  // Check header or query param
  const headerToken = request.headers.get("authorization")?.replace("Bearer ", "");
  const queryToken = request.nextUrl.searchParams.get("token");

  const authorized = headerToken === adminToken || queryToken === adminToken;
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
      .where(sql`${pageviews.createdAt} >= ${oneDayAgo}`);

    // 7-day unique visitors
    const weeklyVisitors = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${pageviews.visitorHash})` })
      .from(pageviews)
      .where(sql`${pageviews.createdAt} >= ${sevenDaysAgo}`);

    // 30-day unique visitors
    const monthlyVisitors = await db
      .select({ count: sql<number>`COUNT(DISTINCT ${pageviews.visitorHash})` })
      .from(pageviews)
      .where(sql`${pageviews.createdAt} >= ${thirtyDaysAgo}`);

    // Daily pageviews
    const dailyPageviews = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(pageviews)
      .where(sql`${pageviews.createdAt} >= ${oneDayAgo}`);

    // 7-day pageviews
    const weeklyPageviews = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(pageviews)
      .where(sql`${pageviews.createdAt} >= ${sevenDaysAgo}`);

    // 30-day pageviews
    const monthlyPageviews = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(pageviews)
      .where(sql`${pageviews.createdAt} >= ${thirtyDaysAgo}`);

    // Top referrers (last 30 days)
    const topReferrers = await db
      .select({
        referrer: pageviews.referrerHost,
        count: sql<number>`COUNT(*)`,
      })
      .from(pageviews)
      .where(sql`${pageviews.createdAt} >= ${thirtyDaysAgo} AND ${pageviews.referrerHost} IS NOT NULL`)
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
      .where(sql`${pageviews.createdAt} >= ${thirtyDaysAgo} AND ${pageviews.utmSource} IS NOT NULL`)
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
      .where(sql`${analyticsEvents.createdAt} >= ${thirtyDaysAgo}`)
      .groupBy(analyticsEvents.eventName)
      .orderBy(sql`COUNT(*) DESC`);

    // Funnel analysis (last 30 days)
    const funnelEvents = ["room_created", "room_joined", "level_started", "level_cleared", "pass_clicked", "checkout_started", "pass_paid"];
    const funnelCounts: Record<string, number> = {};
    
    for (const event of funnelEvents) {
      const result = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(analyticsEvents)
        .where(sql`${analyticsEvents.createdAt} >= ${thirtyDaysAgo} AND ${analyticsEvents.eventName} = ${event}`);
      funnelCounts[event] = Number(result[0]?.count || 0);
    }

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
    });
  } catch (error) {
    console.error("Stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
