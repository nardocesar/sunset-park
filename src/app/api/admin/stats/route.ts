import { NextResponse } from "next/server";
import postgres from "postgres";

/**
 * GET /api/admin/stats
 * Returns room statistics over the past 7 days:
 * - roomsCreated: total rooms created
 * - roomsStarted: rooms where a match started
 * - roomsWithAClear: rooms with at least one level cleared
 */
export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Database not configured" }, { status: 500 });
  }

  try {
    const sql = postgres(process.env.DATABASE_URL);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Count rooms created in past 7d
    const roomsCreated = await sql`
      SELECT COUNT(DISTINCT event->>'roomId') as count
      FROM analytics_events
      WHERE event->>'event' = 'room_created'
        AND created_at >= ${sevenDaysAgo.toISOString()}
    `;

    // Count rooms started (match started) in past 7d
    const roomsStarted = await sql`
      SELECT COUNT(DISTINCT event->>'roomId') as count
      FROM analytics_events
      WHERE event->>'event' = 'room_started'
        AND created_at >= ${sevenDaysAgo.toISOString()}
    `;

    // Count distinct sessions that cleared at least one level in past 7d
    const roomsWithAClear = await sql`
      SELECT COUNT(DISTINCT session_id) as count
      FROM analytics_events
      WHERE event->>'event' = 'room_level_cleared'
        AND created_at >= ${sevenDaysAgo.toISOString()}
    `;

    await sql.end();

    return NextResponse.json({
      roomsCreated: parseInt(roomsCreated[0]?.count || "0", 10),
      roomsStarted: parseInt(roomsStarted[0]?.count || "0", 10),
      roomsWithAClear: parseInt(roomsWithAClear[0]?.count || "0", 10),
    });
  } catch (error) {
    console.error("[admin/stats] Error:", error);
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
