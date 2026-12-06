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
    const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : null;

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

    // Only grant if payment is complete (not async pending)
    if (session.payment_status === "paid") {
      // Update purchase to paid (idempotent)
      await db
        .update(purchases)
        .set({
          status: "paid",
          paidAt: new Date(),
          stripePaymentIntentId: paymentIntentId,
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
    } else {
      // Payment is not complete yet (e.g. async payment pending)
      console.log(`Checkout ${checkoutId} completed but payment_status is ${session.payment_status} - waiting for async payment`);
      await db
        .update(purchases)
        .set({
          stripePaymentIntentId: paymentIntentId,
          rawEvent: event,
        })
        .where(eq(purchases.id, purchase.id));
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle checkout.session.async_payment_succeeded (for async payment methods)
  if (eventType === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutId = session.id;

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

    // Update purchase to paid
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
      console.log(`Granted Sunset Pass to player ${purchase.playerId} via Stripe (async payment)`);

      // Track pass_paid event
      await trackEvent("pass_paid", undefined, {
        product: purchase.product,
        provider: "stripe",
        currency: purchase.currency,
        amountCents: purchase.amountCents,
      });
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle checkout.session.async_payment_failed (for async payment failures)
  if (eventType === "checkout.session.async_payment_failed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutId = session.id;

    await db
      .update(purchases)
      .set({
        status: "failed",
        rawEvent: event,
      })
      .where(eq(purchases.stripeCheckoutId, checkoutId));

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle charge.refunded
  if (eventType === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : null;

    if (paymentIntentId) {
      // Find the specific purchase by payment intent ID
      const [purchase] = await db
        .select()
        .from(purchases)
        .where(and(eq(purchases.stripePaymentIntentId, paymentIntentId), eq(purchases.status, "paid")))
        .limit(1);

      if (purchase) {
        // Update only this specific purchase to refunded
        await db
          .update(purchases)
          .set({
            status: "refunded",
            rawEvent: event,
          })
          .where(eq(purchases.id, purchase.id));

        console.log(`Marked purchase ${purchase.id} as refunded`);

        // TODO: Revoke entitlements on full refund
        // For Sunset Pass, would need to:
        // - Remove cosmetics from player_cosmetics
        // - Reset badge in player_equipped
        // - Consider whether to revoke if player already used the content
      } else {
        console.warn(`Purchase not found for payment intent ${paymentIntentId} - may be already refunded`);
      }
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Unknown event type - still return 200 to acknowledge receipt
  console.log(`Unhandled Stripe webhook event: ${eventType}`);
  return NextResponse.json({ status: "ok" }, { status: 200 });
}
