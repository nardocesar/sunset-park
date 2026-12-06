import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { db } from "@/db";
import { purchases, playerCosmetics, playerEquipped } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";

// Verify Abacate Pay webhook signature
function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  const hmac = createHmac("sha256", secret);
  hmac.update(payload);
  const expectedSignature = hmac.digest("hex");
  return signature === expectedSignature;
}

// Grant Sunset Pass cosmetics to a player
async function grantSunsetPass(playerId: string) {
  const cosmetics = [
    "hat_sheriff",
    "hat_bandana",
    "hat_cowboy",
    "color_gold",
    "color_silver",
    "trail_dust",
  ];

  // Grant cosmetics (idempotent - ignore conflicts)
  for (const cosmeticId of cosmetics) {
    await db
      .insert(playerCosmetics)
      .values({
        playerId,
        cosmeticId,
      })
      .onConflictDoNothing();
  }

  // Set default equipped cosmetics if not already set
  const existing = await db.select().from(playerEquipped).where(eq(playerEquipped.playerId, playerId)).limit(1);

  if (existing.length === 0) {
    await db.insert(playerEquipped).values({
      playerId,
      hat: "hat_sheriff",
      trail: null,
      badge: true,
    });
  } else {
    // Update badge to true
    await db.update(playerEquipped).set({ badge: true }).where(eq(playerEquipped.playerId, playerId));
  }
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.ABACATEPAY_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("ABACATEPAY_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  // Verify webhook secret in query params
  const url = new URL(req.url);
  const querySecret = url.searchParams.get("webhookSecret");

  if (querySecret !== webhookSecret) {
    console.error("Invalid webhook secret in query params");
    return NextResponse.json({ error: "Invalid webhook secret" }, { status: 401 });
  }

  // Verify HMAC signature
  const signature = req.headers.get("x-webhook-signature");
  if (!signature) {
    console.error("Missing X-Webhook-Signature header");
    return NextResponse.json({ error: "Missing signature" }, { status: 401 });
  }

  const body = await req.text();

  if (!verifyWebhookSignature(body, signature, webhookSecret)) {
    console.error("Invalid webhook signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // Parse event
  const event = JSON.parse(body);
  const eventType = event.kind;
  const checkoutId = event.data?.id;

  console.log(`Received webhook: ${eventType} for checkout ${checkoutId}`);

  // Handle checkout.completed
  if (eventType === "checkout.completed") {
    // Find the purchase by checkout ID
    const [purchase] = await db
      .select()
      .from(purchases)
      .where(and(eq(purchases.abacateCheckoutId, checkoutId), eq(purchases.status, "pending")))
      .limit(1);

    if (!purchase) {
      console.warn(`Purchase not found for checkout ${checkoutId} - may be duplicate webhook`);
      return NextResponse.json({ status: "ok" }, { status: 200 });
    }

    // Update purchase to paid (idempotent)
    await db
      .update(purchases)
      .set({
        status: "paid",
        paidAt: new Date(),
        rawEvent: event,
      })
      .where(eq(purchases.id, purchase.id));

    // Grant entitlements
    if (purchase.product === "sunset_pass") {
      await grantSunsetPass(purchase.playerId);
      console.log(`Granted Sunset Pass to player ${purchase.playerId} via AbacatePay`);
      
      // Track pass_paid event (server-side, no request context)
      await trackEvent("pass_paid", undefined, { 
        product: purchase.product,
        provider: purchase.provider,
        currency: purchase.currency,
        amountCents: purchase.amountCents 
      });
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle checkout.refunded
  if (eventType === "checkout.refunded") {
    await db
      .update(purchases)
      .set({
        status: "refunded",
        rawEvent: event,
      })
      .where(eq(purchases.abacateCheckoutId, checkoutId));

    // TODO: Revoke entitlements (optional - depends on refund policy)

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle checkout.disputed
  if (eventType === "checkout.disputed") {
    await db
      .update(purchases)
      .set({
        status: "disputed",
        rawEvent: event,
      })
      .where(eq(purchases.abacateCheckoutId, checkoutId));

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Unknown event type - still return 200 to acknowledge receipt
  console.log(`Unhandled webhook event: ${eventType}`);
  return NextResponse.json({ status: "ok" }, { status: 200 });
}
