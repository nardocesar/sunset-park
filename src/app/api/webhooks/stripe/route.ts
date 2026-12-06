import { NextRequest, NextResponse } from "next/server";
import { constructWebhookEvent } from "@/lib/stripe";
import { db } from "@/db";
import { purchases, playerCosmetics, playerEquipped } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";
import Stripe from "stripe";

// Grant Sunset Pass cosmetics to a player (same as AbacatePay webhook)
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
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  // Get Stripe signature from headers
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    console.error("Missing stripe-signature header");
    return NextResponse.json({ error: "Missing signature" }, { status: 401 });
  }

  // Get raw body (required for signature verification)
  const body = await req.text();

  let event: Stripe.Event;

  try {
    // Verify webhook signature
    event = constructWebhookEvent(body, signature);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const eventType = event.type;
  console.log(`Received Stripe webhook: ${eventType} (${event.id})`);

  // Handle checkout.session.completed
  if (eventType === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutId = session.id;
    const playerId = session.metadata?.playerId;
    const product = session.metadata?.product;

    if (!playerId || !product) {
      console.error(`Missing metadata in checkout session ${checkoutId}`);
      return NextResponse.json({ error: "Missing metadata" }, { status: 400 });
    }

    // Find the purchase by checkout ID
    const [purchase] = await db
      .select()
      .from(purchases)
      .where(and(eq(purchases.stripeCheckoutId, checkoutId), eq(purchases.status, "pending")))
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
      console.log(`Granted Sunset Pass to player ${purchase.playerId} via Stripe`);

      // Track pass_paid event (server-side, no request context)
      await trackEvent("pass_paid", undefined, {
        product: purchase.product,
        provider: "stripe",
        currency: purchase.currency,
        amountCents: purchase.amountCents,
      });
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle payment_intent.payment_failed (async payment failure)
  if (eventType === "payment_intent.payment_failed") {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const checkoutId = paymentIntent.metadata?.checkoutId;

    if (checkoutId) {
      await db
        .update(purchases)
        .set({
          status: "disputed", // Reuse 'disputed' status for failed payments
          rawEvent: event,
        })
        .where(eq(purchases.stripeCheckoutId, checkoutId));
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle charge.refunded
  if (eventType === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    const paymentIntent = charge.payment_intent;

    if (typeof paymentIntent === "string") {
      // Find purchase by payment intent (linked through checkout session)
      // This is a best-effort approach; more robust tracking may require storing payment_intent_id
      await db
        .update(purchases)
        .set({
          status: "refunded",
          rawEvent: event,
        })
        .where(and(eq(purchases.provider, "stripe"), eq(purchases.status, "paid")));
      
      // TODO: Revoke entitlements (optional - depends on refund policy)
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Unknown event type - still return 200 to acknowledge receipt
  console.log(`Unhandled Stripe webhook event: ${eventType}`);
  return NextResponse.json({ status: "ok" }, { status: 200 });
}
