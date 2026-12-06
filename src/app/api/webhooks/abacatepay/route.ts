import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { db } from "@/db";
import { purchases } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";
import { grantSunsetPass, revokeSunsetPass } from "@/lib/entitlements";
import { safeEqual } from "@/lib/requestGuard";

// Verify Abacate Pay webhook signature
function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  const expectedSignature = createHmac("sha256", secret).update(payload).digest("hex");
  return safeEqual(signature, expectedSignature);
}

/** Reembolso ou contestação: marca a compra e tira o Pass de quem não tem outra paga. */
async function undoPurchase(checkoutId: string, status: "refunded" | "disputed", event: unknown) {
  const undone = await db
    .update(purchases)
    .set({ status, rawEvent: event })
    .where(and(eq(purchases.abacateCheckoutId, checkoutId), eq(purchases.status, "paid")))
    .returning();
  for (const p of undone) {
    if (p.product === "sunset_pass" && (await revokeSunsetPass(p.playerId))) {
      console.log(`Revoked Sunset Pass from player ${p.playerId} (${status} via AbacatePay)`);
    }
  }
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
    // pending → paid numa operação só: entrega repetida ou simultânea não concede duas vezes
    const [purchase] = await db
      .update(purchases)
      .set({ status: "paid", paidAt: new Date(), rawEvent: event })
      .where(and(eq(purchases.abacateCheckoutId, checkoutId), eq(purchases.status, "pending")))
      .returning();

    if (!purchase) {
      console.warn(`Purchase not found for checkout ${checkoutId} - may be duplicate webhook`);
      return NextResponse.json({ status: "ok" }, { status: 200 });
    }

    // Grant entitlements
    if (purchase.product === "sunset_pass") {
      await grantSunsetPass(purchase.playerId);
      console.log(`Granted Sunset Pass to player ${purchase.playerId} via AbacatePay`);

      // Track pass_paid event (server-side, no request context)
      await trackEvent("pass_paid", undefined, {
        product: purchase.product,
        provider: purchase.provider,
        currency: purchase.currency,
        amountCents: purchase.amountCents,
      });
    }

    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  if (eventType === "checkout.refunded") {
    await undoPurchase(checkoutId, "refunded", event);
    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  if (eventType === "checkout.disputed") {
    await undoPurchase(checkoutId, "disputed", event);
    return NextResponse.json({ status: "ok" }, { status: 200 });
  }

  // Unknown event type - still return 200 to acknowledge receipt
  console.log(`Unhandled webhook event: ${String(eventType)}`);
  return NextResponse.json({ status: "ok" }, { status: 200 });
}
