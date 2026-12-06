import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/auth";
import { db } from "@/db";
import { playerCosmetics, playerEquipped } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { hasSunsetPass } from "@/lib/entitlements";

export async function POST(req: NextRequest) {
  const sessionCookie = req.cookies.get("session");

  if (!sessionCookie) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const session = verifySessionToken(sessionCookie.value);

  if (!session) {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const { hat, trail, badge } = body ?? {};

  const isId = (v: unknown) => v === null || v === undefined || (typeof v === "string" && v.length <= 64);
  if (!isId(hat) || !isId(trail) || !(badge === undefined || typeof badge === "boolean")) {
    return NextResponse.json({ error: "Invalid cosmetics" }, { status: 400 });
  }

  // o selo de apoiador é do Pass: sem compra paga não liga
  if (badge && !(await hasSunsetPass(session.playerId))) {
    return NextResponse.json({ error: "You don't own the Sunset Pass" }, { status: 403 });
  }

  // Verify ownership of cosmetics
  for (const id of [hat, trail]) {
    if (!id) continue;
    const owned = await db
      .select()
      .from(playerCosmetics)
      .where(and(eq(playerCosmetics.playerId, session.playerId), eq(playerCosmetics.cosmeticId, id)))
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
      hat: hat || null,
      trail: trail || null,
      badge: badge ?? false,
    })
    .onConflictDoUpdate({
      target: playerEquipped.playerId,
      set: {
        hat: hat || null,
        trail: trail || null,
        badge: badge ?? false,
      },
    });

  return NextResponse.json({ success: true });
}
