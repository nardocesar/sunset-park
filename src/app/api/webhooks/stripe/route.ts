import { NextRequest, NextResponse } from "next/server";
import { constructWebhookEvent } from "@/lib/stripe";
import { db } from "@/db";
import { purchases, players } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";
import { payPurchase, undoPurchase } from "@/lib/entitlements";
import { sendOwnerNotification } from "@/lib/email";
import { fulfillStripeCheckout, sendDeliveryEmail } from "@/lib/fulfillment";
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

  // Pagamento concluído (cartão no completed; Pix no async_payment_succeeded). Convidado
  // não tem compra criada antes: fulfillStripeCheckout cria a linha (idempotente) e concede.
  if (eventType === "checkout.session.completed" || eventType === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const isPaid = eventType === "checkout.session.async_payment_succeeded" || session.payment_status === "paid";
    let result;
    try {
      result = await fulfillStripeCheckout(session, event, { paid: isPaid });
    } catch (error) {
      console.error(`Failed to fulfill checkout ${session.id}:`, error);
      return NextResponse.json({ error: "Database error" }, { status: 500 });
    }
    if (result.kind === "skipped") console.warn(`Checkout ${session.id} skipped: ${result.reason}`);
    else if (result.kind === "pending") console.log(`Checkout ${session.id} awaiting async payment`);
    else if (result.kind === "already") console.log(`Checkout ${session.id} already fulfilled`);
    else {
      await paid(result.purchase, `${eventType} ${session.id}`);
      if (result.purchase.product === "sunset_pass") {
        try {
          await sendDeliveryEmail(result.purchase, session.metadata?.lang === "pt" ? "pt" : "en");
        } catch (error) {
          // o Pass já foi concedido; o comprador ainda entra pelo login normal com o e-mail
          console.error(`Delivery email failed for purchase ${result.purchase.id}:`, error);
        }
      }
    }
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
