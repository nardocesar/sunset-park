import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { magicLinks, players } from "@/db/schema";
import { eq, and, isNull, gt } from "drizzle-orm";
import { authConfigured, createSessionToken, hashMagicLinkToken } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const token = new URL(req.url).searchParams.get("token");
  // atrás do servidor custom o req.url sai como localhost:3000: o destino vem do SITE_URL,
  // o mesmo endereço que foi no email
  const origin = process.env.SITE_URL || new URL(req.url).origin;

  if (!authConfigured()) {
    return NextResponse.redirect(new URL("/?error=signin-unavailable", origin));
  }

  if (!token || token.length > 128) {
    return NextResponse.redirect(new URL("/?error=invalid-token", origin));
  }

  const tokenHash = hashMagicLinkToken(token);

  // Consome o link numa operação só: dois cliques simultâneos não abrem duas sessões
  const [magicLink] = await db
    .update(magicLinks)
    .set({ usedAt: new Date() })
    .where(and(eq(magicLinks.token, tokenHash), isNull(magicLinks.usedAt), gt(magicLinks.expiresAt, new Date())))
    .returning();

  if (!magicLink) {
    const [stale] = await db.select().from(magicLinks).where(eq(magicLinks.token, tokenHash)).limit(1);
    const error = stale && !stale.usedAt ? "expired-token" : "invalid-token";
    return NextResponse.redirect(new URL(`/?error=${error}`, origin));
  }

  // Get player
  const [player] = await db.select().from(players).where(eq(players.id, magicLink.playerId)).limit(1);

  if (!player) {
    return NextResponse.redirect(new URL("/?error=player-not-found", origin));
  }

  // Create session token
  const sessionToken = createSessionToken(player.id, player.email);

  // Set httpOnly cookie
  const response = NextResponse.redirect(new URL("/?signin=success", origin));
  response.cookies.set("session", sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  });

  return response;
}
