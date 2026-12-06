import { NextRequest, NextResponse } from "next/server";
import { constructWebhookEvent } from "@/lib/stripe";
import { db } from "@/db";
import { purchases } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";
import { grantSunsetPass, revokeSunsetPass } from "@/lib/entitlements";
import Stripe from "stripe";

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

    // Only grant if payment is complete (not async pending)
    if (session.payment_status === "paid") {
      // pending → paid numa operação só: entrega repetida ou simultânea não concede duas vezes
      const [purchase] = await db
        .update(purchases)
        .set({
          status: "paid",
          paidAt: new Date(),
          stripePaymentIntentId: paymentIntentId,
          rawEvent: event,
        })
        .where(and(eq(purchases.stripeCheckoutId, checkoutId), eq(purchases.status, "pending")))
        .returning();

      if (!purchase) {
        console.warn(`Purchase not found for checkout ${checkoutId} - may be duplicate webhook`);
        return NextResponse.json({ status: "ok" }, { status: 200 });
      }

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
        .where(and(eq(purchases.stripeCheckoutId, checkoutId), eq(purchases.status, "pending")));
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle checkout.session.async_payment_succeeded (for async payment methods)
  if (eventType === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutId = session.id;

    // pending → paid numa operação só
    const [purchase] = await db
      .update(purchases)
      .set({
        status: "paid",
        paidAt: new Date(),
        rawEvent: event,
      })
      .where(and(eq(purchases.stripeCheckoutId, checkoutId), eq(purchases.status, "pending")))
      .returning();

    if (!purchase) {
      console.warn(`Purchase not found for checkout ${checkoutId} - may be duplicate webhook`);
      return NextResponse.json({ status: "ok" }, { status: 200 });
    }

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
      .where(and(eq(purchases.stripeCheckoutId, checkoutId), eq(purchases.status, "pending")));

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Handle charge.refunded
  if (eventType === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : null;

    // `refunded` só fica true no reembolso total; parcial mantém o Pass
    if (paymentIntentId && charge.refunded) {
      const [purchase] = await db
        .update(purchases)
        .set({
          status: "refunded",
          rawEvent: event,
        })
        .where(and(eq(purchases.stripePaymentIntentId, paymentIntentId), eq(purchases.status, "paid")))
        .returning();

      if (purchase) {
        console.log(`Marked purchase ${purchase.id} as refunded`);
        if (purchase.product === "sunset_pass" && (await revokeSunsetPass(purchase.playerId))) {
          console.log(`Revoked Sunset Pass from player ${purchase.playerId} (refunded via Stripe)`);
        }
      } else {
        console.warn(`Purchase not found for payment intent ${paymentIntentId} - may be already refunded`);
      }
    } else if (paymentIntentId) {
      console.log(`Partial refund on payment intent ${paymentIntentId} - Sunset Pass kept`);
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Contestação (chargeback): mesmo tratamento da AbacatePay, o Pass sai
  if (eventType === "charge.dispute.created") {
    const dispute = event.data.object as Stripe.Dispute;
    const paymentIntentId = typeof dispute.payment_intent === "string" ? dispute.payment_intent : null;
    if (paymentIntentId) {
      const [purchase] = await db
        .update(purchases)
        .set({ status: "disputed", rawEvent: event })
        .where(and(eq(purchases.stripePaymentIntentId, paymentIntentId), eq(purchases.status, "paid")))
        .returning();
      if (purchase?.product === "sunset_pass" && (await revokeSunsetPass(purchase.playerId))) {
        console.log(`Revoked Sunset Pass from player ${purchase.playerId} (disputed via Stripe)`);
      }
    }
    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Unknown event type - still return 200 to acknowledge receipt
  console.log(`Unhandled Stripe webhook event: ${eventType}`);
  return NextResponse.json({ status: "ok" }, { status: 200 });
}
