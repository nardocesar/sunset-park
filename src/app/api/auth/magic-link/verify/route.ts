import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { magicLinks, players } from "@/db/schema";
import { eq, and, isNull } from "drizzle-orm";
import { createSessionToken } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return NextResponse.redirect(new URL("/?error=invalid-token", url.origin));
  }

  // Find magic link
  const [magicLink] = await db
    .select()
    .from(magicLinks)
    .where(and(eq(magicLinks.token, token), isNull(magicLinks.usedAt)))
    .limit(1);

  if (!magicLink) {
    return NextResponse.redirect(new URL("/?error=invalid-token", url.origin));
  }

  // Check expiry
  if (magicLink.expiresAt < new Date()) {
    return NextResponse.redirect(new URL("/?error=expired-token", url.origin));
  }

  // Mark as used
  await db.update(magicLinks).set({ usedAt: new Date() }).where(eq(magicLinks.id, magicLink.id));

  // Get player
  const [player] = await db.select().from(players).where(eq(players.id, magicLink.playerId)).limit(1);

  if (!player) {
    return NextResponse.redirect(new URL("/?error=player-not-found", url.origin));
  }

  // Create session token
  const sessionToken = createSessionToken(player.id, player.email);

  // Set httpOnly cookie
  const response = NextResponse.redirect(new URL("/?signin=success", url.origin));
  response.cookies.set("session", sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  });

  return response;
}
