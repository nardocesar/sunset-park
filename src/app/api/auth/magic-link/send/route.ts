import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, magicLinks } from "@/db/schema";
import { eq } from "drizzle-orm";
import { authConfigured, generateMagicLinkToken, getMagicLinkExpiry, hashMagicLinkToken } from "@/lib/auth";
import { inboxKey, sendMagicLink } from "@/lib/email";
import { ipLimiter, keyLimiter } from "@/lib/requestGuard";

const MAX_EMAIL = 254;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Sem limite, qualquer um usaria o site para encher a caixa de alguém (e a conta do Resend). */
const perIp = ipLimiter(10 * 60_000, 5);
const perEmail = keyLimiter(15 * 60_000, 3);
/** Teto do site inteiro: protege a cota do Resend mesmo de quem tem muitos IPs. */
const siteWide = keyLimiter(10 * 60_000, 60);


export async function POST(req: NextRequest) {
  if (!authConfigured()) {
    return NextResponse.json({ error: "Sign in is unavailable" }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  const email = body?.email;

  if (typeof email !== "string" || email.length > MAX_EMAIL || !EMAIL_RE.test(email.trim())) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const normalizedEmail = email.toLowerCase().trim();

  const limited = !perIp(req.headers) ? "ip" : !perEmail(inboxKey(normalizedEmail)) ? "inbox" : !siteWide("all") ? "sitewide" : null;
  if (limited) {
    // o teto do site inteiro trava login de todo mundo: precisa aparecer no log
    if (limited === "sitewide") console.warn(JSON.stringify({ event: "rate_limited", what: "magic_link_sitewide" }));
    return NextResponse.json({ error: "Too many requests, try again in a few minutes" }, { status: 429 });
  }

  // Find or create player
  let [player] = await db.select().from(players).where(eq(players.email, normalizedEmail)).limit(1);

  if (!player) {
    [player] = await db
      .insert(players)
      .values({ email: normalizedEmail })
      .onConflictDoNothing()
      .returning();
    // corrida com outro pedido para o mesmo email: o outro criou
    player ??= (await db.select().from(players).where(eq(players.email, normalizedEmail)).limit(1))[0];
  }

  // Generate magic link token (only the hash goes to the DB)
  const token = generateMagicLinkToken();
  const expiresAt = getMagicLinkExpiry();

  await db.insert(magicLinks).values({
    playerId: player.id,
    token: hashMagicLinkToken(token),
    expiresAt,
  });

  // Send email
  const siteUrl = process.env.SITE_URL || "http://localhost:3000";
  const magicLinkUrl = `${siteUrl}/api/auth/magic-link/verify?token=${token}`;

  try {
    await sendMagicLink(normalizedEmail, magicLinkUrl);
  } catch (error) {
    console.error("Failed to send magic link email:", error);
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    message: "Magic link sent to your email",
  });
}
