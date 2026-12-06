import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, createEntitlementToken } from "@/lib/auth";
import { db } from "@/db";
import { players, playerCosmetics, playerEquipped, purchases } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const sessionCookie = req.cookies.get("session");

  if (!sessionCookie) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  const session = verifySessionToken(sessionCookie.value);

  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  // Get player details
  const [player] = await db.select().from(players).where(eq(players.id, session.playerId)).limit(1);

  if (!player) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  // Get owned cosmetics
  const ownedCosmetics = await db
    .select()
    .from(playerCosmetics)
    .where(eq(playerCosmetics.playerId, player.id));

  // Get equipped cosmetics
  const [equipped] = await db.select().from(playerEquipped).where(eq(playerEquipped.playerId, player.id)).limit(1);

  // Check if player has Sunset Pass
  const hasSunsetPass = await db
    .select()
    .from(purchases)
    .where(and(eq(purchases.playerId, player.id), eq(purchases.product, "sunset_pass"), eq(purchases.status, "paid")))
    .limit(1);

  const cosmeticIds = ownedCosmetics.map((c) => c.cosmeticId);

  // Create entitlement token for WebSocket
  const entitlementToken = createEntitlementToken(player.id, cosmeticIds, equipped?.badge ?? false);

  return NextResponse.json({
    authenticated: true,
    player: {
      id: player.id,
      email: player.email,
    },
    hasSunsetPass: hasSunsetPass.length > 0,
    cosmetics: cosmeticIds,
    equipped: {
      hat: equipped?.hat ?? null,
      trail: equipped?.trail ?? null,
      badge: equipped?.badge ?? false,
    },
    entitlementToken,
  });
}
