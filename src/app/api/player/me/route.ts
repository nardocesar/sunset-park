import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, createEntitlementToken } from "@/lib/auth";
import { db } from "@/db";
import { players, playerCosmetics, playerEquipped } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hasSunsetPass } from "@/lib/entitlements";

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
  const pass = await hasSunsetPass(player.id);

  const cosmeticIds = ownedCosmetics.map((c) => c.cosmeticId);
  // o selo é do Pass: sem compra paga não aparece, mesmo que tenha ficado marcado
  const badge = pass && (equipped?.badge ?? false);

  // Create entitlement token for WebSocket
  const entitlementToken = createEntitlementToken(player.id, cosmeticIds, badge, pass);

  return NextResponse.json({
    authenticated: true,
    player: {
      id: player.id,
      email: player.email,
    },
    hasSunsetPass: pass,
    cosmetics: cosmeticIds,
    equipped: {
      hat: equipped?.hat ?? null,
      trail: equipped?.trail ?? null,
      badge,
    },
    entitlementToken,
  });
}
