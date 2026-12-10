import { NextRequest, NextResponse } from "next/server";
import { constructWebhookEvent } from "@/lib/stripe";
import { db } from "@/db";
import { purchases, players } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";
import { payPurchase, undoPurchase } from "@/lib/entitlements";
import { sendOwnerNotification } from "@/lib/email";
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

  const ok = () => NextResponse.json({ status: "ok" }, { status: 200 });

  async function paid(purchase: Awaited<ReturnType<typeof payPurchase>>, how: string) {
    if (!purchase) {
      console.warn(`Purchase not found for ${how} - may be duplicate webhook`);
      return;
    }
    if (purchase.product === "sunset_pass") {
      console.log(`Granted Sunset Pass to player ${purchase.playerId} via Stripe (${how})`);
      await trackEvent("pass_paid", undefined, {
        product: purchase.product,
        provider: "stripe",
        currency: purchase.currency,
        amountCents: purchase.amountCents,
        founderNumber: purchase.founderNumber || undefined,
      });

      // Fire-and-forget owner notification
      (async () => {
        try {
          const [player] = await db.select().from(players).where(eq(players.id, purchase.playerId)).limit(1);
          if (player) {
            await sendOwnerNotification({
              eventType: "payment",
              amountCents: purchase.amountCents,
              currency: purchase.currency,
              provider: "stripe",
              playerEmail: player.email,
            });
          }
        } catch (error) {
          console.error("Failed to send owner notification:", error);
        }
      })();
    } else if (purchase.product === "tip") {
      console.log(`Recorded tip from player ${purchase.playerId} via Stripe (${how})`);
      await trackEvent("tip_paid", undefined, {
        product: purchase.product,
        provider: "stripe",
        currency: purchase.currency,
        amountCents: purchase.amountCents,
      });

      // Fire-and-forget owner notification
      (async () => {
        try {
          const [player] = await db.select().from(players).where(eq(players.id, purchase.playerId)).limit(1);
          if (player) {
            await sendOwnerNotification({
              eventType: "payment",
              amountCents: purchase.amountCents,
              currency: purchase.currency,
              provider: "stripe",
              playerEmail: player.email,
            });
          }
        } catch (error) {
          console.error("Failed to send owner notification:", error);
        }
      })();
    }
  }

  async function undo(paymentIntentId: string, status: "refunded" | "disputed") {
    const undone = await undoPurchase(eq(purchases.stripePaymentIntentId, paymentIntentId), status, event);
    if (undone.length === 0) console.warn(`No paid purchase for payment intent ${paymentIntentId} (${status})`);
    for (const { purchase, revoked } of undone) {
      console.log(`Marked purchase ${purchase.id} as ${status}${revoked ? ", Sunset Pass revoked" : ""}`);

      // Fire-and-forget owner notification
      if (revoked) {
        (async () => {
          try {
            const [player] = await db.select().from(players).where(eq(players.id, purchase.playerId)).limit(1);
            if (player) {
              await sendOwnerNotification({
                eventType: status === "refunded" ? "refund" : "dispute_opened",
                amountCents: purchase.amountCents,
                currency: purchase.currency,
                provider: "stripe",
                playerEmail: player.email,
              });
            }
          } catch (error) {
            console.error("Failed to send owner notification:", error);
          }
        })();
      }
    }
  }

  // Handle checkout.session.completed
  if (eventType === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutId = session.id;
    let playerId = session.metadata?.playerId;
    const product = session.metadata?.product;
    const isGuest = session.metadata?.guest === "1";
    const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : null;

    // Guest checkout: find or create player by email
    if (isGuest && !playerId) {
      const email = session.customer_details?.email;
      if (!email) {
        // No email - log and return 200 (don't return 400)
        console.warn(`Guest checkout ${checkoutId} has no email - cannot create player`);
        return ok();
      }

      try {
        const { findOrCreatePlayerByEmail } = await import("@/lib/players");
        const player = await findOrCreatePlayerByEmail(email);
        playerId = String(player.id);
        console.log(`Guest checkout: found/created player ${playerId} for email ${email}`);
      } catch (error) {
        console.error(`Failed to find/create player for email ${email}:`, error);
        return NextResponse.json({ error: "Database error" }, { status: 500 });
      }
    }

    if (!playerId || !product) {
      // Log but don't return 400
      console.warn(`Missing playerId or product in checkout session ${checkoutId}`);
      return ok();
    }

    // Check if purchase already exists for this checkout
    const [existingPurchase] = await db
      .select()
      .from(purchases)
      .where(eq(purchases.stripeCheckoutId, checkoutId))
      .limit(1);

    // Create purchase if it doesn't exist (guest checkout without logged-in creation)
    if (!existingPurchase) {
      try {
        await db.insert(purchases).values({
          playerId,
          product,
          provider: "stripe",
          currency: session.currency?.toUpperCase() || "USD",
          amountCents: session.amount_total || 0,
          stripeCheckoutId: checkoutId,
          stripePaymentIntentId: paymentIntentId,
          status: session.payment_status === "paid" ? "paid" : "pending",
          paidAt: session.payment_status === "paid" ? new Date() : null,
          rawEvent: event,
        }).onConflictDoNothing();
        console.log(`Created purchase for guest checkout ${checkoutId}`);
      } catch (error) {
        console.error(`Failed to create purchase for checkout ${checkoutId}:`, error);
        return NextResponse.json({ error: "Database error" }, { status: 500 });
      }
    }

    // Only grant if payment is complete (not async pending)
    if (session.payment_status === "paid") {
      const purchase = await payPurchase(eq(purchases.stripeCheckoutId, checkoutId), {
        paidAt: new Date(),
        stripePaymentIntentId: paymentIntentId,
        rawEvent: event,
      });
      await paid(purchase, `checkout ${checkoutId}`);
    } else {
      // Payment is not complete yet (e.g. async payment pending)
      console.log(`Checkout ${checkoutId} completed but payment_status is ${session.payment_status} - waiting for async payment`);
      await db
        .update(purchases)
        .set({ stripePaymentIntentId: paymentIntentId, rawEvent: event })
        .where(and(eq(purchases.stripeCheckoutId, checkoutId), eq(purchases.status, "pending")));
    }
    return ok();
  }

  // Handle checkout.session.async_payment_succeeded (for async payment methods)
  if (eventType === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutId = session.id;
    let playerId = session.metadata?.playerId;
    const product = session.metadata?.product;
    const isGuest = session.metadata?.guest === "1";
    const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : null;

    // Guest checkout: find or create player by email (same as checkout.session.completed)
    if (isGuest && !playerId) {
      const email = session.customer_details?.email;
      if (!email) {
        console.warn(`Async payment ${checkoutId} has no email - cannot create player`);
        return ok();
      }

      try {
        const { findOrCreatePlayerByEmail } = await import("@/lib/players");
        const player = await findOrCreatePlayerByEmail(email);
        playerId = String(player.id);
        console.log(`Async payment: found/created player ${playerId} for email ${email}`);
      } catch (error) {
        console.error(`Failed to find/create player for email ${email}:`, error);
        return NextResponse.json({ error: "Database error" }, { status: 500 });
      }
    }

    if (!playerId || !product) {
      console.warn(`Missing playerId or product in async payment ${checkoutId}`);
      return ok();
    }

    // Check if purchase already exists
    const [existingPurchase] = await db
      .select()
      .from(purchases)
      .where(eq(purchases.stripeCheckoutId, checkoutId))
      .limit(1);

    // Create purchase if it doesn't exist
    if (!existingPurchase) {
      try {
        await db.insert(purchases).values({
          playerId,
          product,
          provider: "stripe",
          currency: session.currency?.toUpperCase() || "USD",
          amountCents: session.amount_total || 0,
          stripeCheckoutId: checkoutId,
          stripePaymentIntentId: paymentIntentId,
          status: "paid",
          paidAt: new Date(),
          rawEvent: event,
        }).onConflictDoNothing();
        console.log(`Created purchase for async payment ${checkoutId}`);
      } catch (error) {
        console.error(`Failed to create purchase for async payment ${checkoutId}:`, error);
        return NextResponse.json({ error: "Database error" }, { status: 500 });
      }
    }

    const purchase = await payPurchase(eq(purchases.stripeCheckoutId, checkoutId), { paidAt: new Date(), rawEvent: event });
    await paid(purchase, `async checkout ${checkoutId}`);
    return ok();
  }

  // Handle checkout.session.async_payment_failed (for async payment failures)
  if (eventType === "checkout.session.async_payment_failed") {
    const session = event.data.object as Stripe.Checkout.Session;
    await db
      .update(purchases)
      .set({ status: "failed", rawEvent: event })
      .where(and(eq(purchases.stripeCheckoutId, session.id), eq(purchases.status, "pending")));
    return ok();
  }

  // `refunded` só fica true no reembolso total; parcial mantém o Pass
  if (eventType === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : null;
    if (paymentIntentId && charge.refunded) await undo(paymentIntentId, "refunded");
    else if (paymentIntentId) console.log(`Partial refund on payment intent ${paymentIntentId} - Sunset Pass kept`);
    return ok();
  }

  // Contestação (chargeback): o Pass sai; se for ganha, volta. Inquiry (`warning_*`) não
  // tira dinheiro da conta: não mexe no Pass.
  if (eventType === "charge.dispute.created" || eventType === "charge.dispute.closed") {
    const dispute = event.data.object as Stripe.Dispute;
    const paymentIntentId = typeof dispute.payment_intent === "string" ? dispute.payment_intent : null;
    if (!paymentIntentId || dispute.status.startsWith("warning_")) return ok();
    // `lost` cobre a inquiry que virou chargeback (ela não dispara outro `created`)
    if (eventType === "charge.dispute.created" || dispute.status === "lost") {
      await undo(paymentIntentId, "disputed");
    } else if (dispute.status === "won") {
      const purchase = await payPurchase(eq(purchases.stripePaymentIntentId, paymentIntentId), { rawEvent: event }, "disputed");
      if (purchase) {
        console.log(`Dispute won: Sunset Pass restored to player ${purchase.playerId}`);

        // Fire-and-forget owner notification
        (async () => {
          try {
            const [player] = await db.select().from(players).where(eq(players.id, purchase.playerId)).limit(1);
            if (player) {
              await sendOwnerNotification({
                eventType: "dispute_won",
                amountCents: purchase.amountCents,
                currency: purchase.currency,
                provider: "stripe",
                playerEmail: player.email,
              });
            }
          } catch (error) {
            console.error("Failed to send owner notification:", error);
          }
        })();
      }
    }
    // Send notification for lost dispute too
    if (eventType === "charge.dispute.closed" && dispute.status === "lost") {
      const [purchase] = await db
        .select()
        .from(purchases)
        .where(and(eq(purchases.stripePaymentIntentId, paymentIntentId), eq(purchases.status, "disputed")))
        .limit(1);
      if (purchase) {
        (async () => {
          try {
            const [player] = await db.select().from(players).where(eq(players.id, purchase.playerId)).limit(1);
            if (player) {
              await sendOwnerNotification({
                eventType: "dispute_lost",
                amountCents: purchase.amountCents,
                currency: purchase.currency,
                provider: "stripe",
                playerEmail: player.email,
              });
            }
          } catch (error) {
            console.error("Failed to send owner notification:", error);
          }
        })();
      }
    }
    return ok();
  }

  // Unknown event type - still return 200 to acknowledge receipt
  console.log(`Unhandled Stripe webhook event: ${eventType}`);
  return ok();
}
