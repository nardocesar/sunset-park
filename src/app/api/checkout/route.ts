import { NextRequest, NextResponse } from "next/server";
import { getAbacateClient, SUNSET_PASS_PRICE_CENTS, paymentsEnabled } from "@/lib/abacate";
import { verifySessionToken } from "@/lib/auth";
import { db } from "@/db";
import { players, purchases } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";

export async function POST(req: NextRequest) {
  if (!paymentsEnabled()) {
    return NextResponse.json({ error: "Payments are disabled" }, { status: 503 });
  }

  // Verify session
  const sessionCookie = req.cookies.get("session");
  if (!sessionCookie) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const session = verifySessionToken(sessionCookie.value);
  if (!session) {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  // Get player
  const [player] = await db.select().from(players).where(eq(players.id, session.playerId)).limit(1);

  if (!player) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  // Check if player already has the Sunset Pass
  const existingPurchase = await db
    .select()
    .from(purchases)
    .where(and(eq(purchases.playerId, player.id), eq(purchases.product, "sunset_pass"), eq(purchases.status, "paid")))
    .limit(1);

  if (existingPurchase.length > 0) {
    return NextResponse.json({ error: "You already own the Sunset Pass" }, { status: 400 });
  }

  try {
    const abacate = getAbacateClient();
    const siteUrl = process.env.SITE_URL || "http://localhost:3000";

    // Create checkout via Abacate Pay
    const response = await abacate.billing.create({
      frequency: "ONE_TIME",
      methods: ["PIX"],
      products: [
        {
          externalId: "sunset_pass",
          name: "Sunset Pass",
          description: "Chapéus, cores extras e salas privadas / Hats, extra colors and private rooms",
          quantity: 1,
          price: SUNSET_PASS_PRICE_CENTS,
        },
      ],
      returnUrl: `${siteUrl}/?checkout=success`,
      completionUrl: `${siteUrl}/?checkout=complete`,
      customer: {
        email: player.email,
      },
    });

    if (!response.data) {
      console.error("Abacate Pay error:", response.error);
      return NextResponse.json({ error: "Failed to create checkout" }, { status: 500 });
    }

    // Create pending purchase record
    await db.insert(purchases).values({
      playerId: player.id,
      product: "sunset_pass",
      abacateCheckoutId: response.data.id,
      status: "pending",
      amountCents: SUNSET_PASS_PRICE_CENTS,
    });

    // Track checkout_started event
    await trackEvent("checkout_started", req, { product: "sunset_pass", amountCents: SUNSET_PASS_PRICE_CENTS });

    return NextResponse.json({
      checkoutUrl: response.data.url,
      checkoutId: response.data.id,
    });
  } catch (error) {
    console.error("Checkout creation failed:", error);
    return NextResponse.json({ error: "Failed to create checkout" }, { status: 500 });
  }
}
