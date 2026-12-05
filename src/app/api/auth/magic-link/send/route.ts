import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, magicLinks } from "@/db/schema";
import { eq } from "drizzle-orm";
import { generateMagicLinkToken, getMagicLinkExpiry } from "@/lib/auth";
import { sendMagicLink } from "@/lib/email";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { email } = body;

  if (!email || typeof email !== "string" || !email.includes("@")) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Find or create player
  let [player] = await db.select().from(players).where(eq(players.email, normalizedEmail)).limit(1);

  if (!player) {
    // Create new player
    [player] = await db
      .insert(players)
      .values({
        email: normalizedEmail,
      })
      .returning();
  }

  // Generate magic link token
  const token = generateMagicLinkToken();
  const expiresAt = getMagicLinkExpiry();

  // Store magic link
  await db.insert(magicLinks).values({
    playerId: player.id,
    token,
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
