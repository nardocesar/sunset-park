import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/auth";
import { db } from "@/db";
import { playerCosmetics, playerEquipped } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const sessionCookie = req.cookies.get("session");

  if (!sessionCookie) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const session = verifySessionToken(sessionCookie.value);

  if (!session) {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  const body = await req.json();
  const { hat, trail, badge } = body;

  // Verify ownership of cosmetics
  if (hat) {
    const owned = await db
      .select()
      .from(playerCosmetics)
      .where(and(eq(playerCosmetics.playerId, session.playerId), eq(playerCosmetics.cosmeticId, hat)))
      .limit(1);

    if (owned.length === 0) {
      return NextResponse.json({ error: "You don't own this cosmetic" }, { status: 403 });
    }
  }

  if (trail) {
    const owned = await db
      .select()
      .from(playerCosmetics)
      .where(and(eq(playerCosmetics.playerId, session.playerId), eq(playerCosmetics.cosmeticId, trail)))
      .limit(1);

    if (owned.length === 0) {
      return NextResponse.json({ error: "You don't own this cosmetic" }, { status: 403 });
    }
  }

  // Update equipped cosmetics
  await db
    .insert(playerEquipped)
    .values({
      playerId: session.playerId,
      hat: hat ?? null,
      trail: trail ?? null,
      badge: badge ?? false,
    })
    .onConflictDoUpdate({
      target: playerEquipped.playerId,
      set: {
        hat: hat ?? null,
        trail: trail ?? null,
        badge: badge ?? false,
      },
    });

  return NextResponse.json({ success: true });
}
