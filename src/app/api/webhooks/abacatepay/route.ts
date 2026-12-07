import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { purchases, players } from "@/db/schema";
import { eq } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";
import { payPurchase, undoPurchase } from "@/lib/entitlements";
import { safeEqual } from "@/lib/requestGuard";
import { sendOwnerNotification } from "@/lib/email";
import { db } from "@/db";

// Verify Abacate Pay webhook signature
function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  const expectedSignature = createHmac("sha256", secret).update(payload).digest("hex");
  return safeEqual(signature, expectedSignature);
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.ABACATEPAY_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("ABACATEPAY_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  // Verify webhook secret in query params (the AbacatePay dashboard puts it in the URL)
  const url = new URL(req.url);
  if (!safeEqual(url.searchParams.get("webhookSecret"), webhookSecret)) {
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
  let event: { kind?: unknown; data?: { id?: unknown } };
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  const eventType = event.kind;
  const checkoutId = event.data?.id;

  if (typeof checkoutId !== "string") {
    console.warn(`Webhook ${String(eventType)} without checkout id`);
    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  console.log(`Received webhook: ${String(eventType)} for checkout ${checkoutId}`);

  // Handle checkout.completed
  if (eventType === "checkout.completed") {
    // pending → paid e a concessão numa transação: entrega repetida ou simultânea não concede duas vezes
    const purchase = await payPurchase(eq(purchases.abacateCheckoutId, checkoutId), { paidAt: new Date(), rawEvent: event });

    if (!purchase) {
      console.warn(`Purchase not found for checkout ${checkoutId} - may be duplicate webhook`);
      return NextResponse.json({ status: "ok" }, { status: 200 });
    }

    // Grant entitlements
    if (purchase.product === "sunset_pass") {
      console.log(`Granted Sunset Pass to player ${purchase.playerId} via AbacatePay`);

      // Track pass_paid event (server-side, no request context)
      await trackEvent("pass_paid", undefined, {
        product: purchase.product,
        provider: purchase.provider,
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
              provider: "abacatepay",
              playerEmail: player.email,
              passGranted: true,
            });
          }
        } catch (error) {
          console.error("Failed to send owner notification:", error);
        }
      })();
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Reembolso ou contestação: marca a compra e tira o Pass de quem não tem outra paga
  if (eventType === "checkout.refunded" || eventType === "checkout.disputed") {
    const status = eventType === "checkout.refunded" ? "refunded" : "disputed";
    for (const { purchase, revoked } of await undoPurchase(eq(purchases.abacateCheckoutId, checkoutId), status, event)) {
      if (revoked) console.log(`Revoked Sunset Pass from player ${purchase.playerId} (${status} via AbacatePay)`);

      // Fire-and-forget owner notification
      (async () => {
        try {
          const [player] = await db.select().from(players).where(eq(players.id, purchase.playerId)).limit(1);
          if (player) {
            await sendOwnerNotification({
              eventType: status === "refunded" ? "refund" : "dispute",
              amountCents: purchase.amountCents,
              currency: purchase.currency,
              provider: "abacatepay",
              playerEmail: player.email,
              passGranted: false,
            });
          }
        } catch (error) {
          console.error("Failed to send owner notification:", error);
        }
      })();
    }
    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Unknown event type - still return 200 to acknowledge receipt
  console.log(`Unhandled webhook event: ${String(eventType)}`);
  return NextResponse.json({ status: "ok" }, { status: 200 });
}
