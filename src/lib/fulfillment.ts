import type Stripe from "stripe";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { magicLinks, players, purchases } from "@/db/schema";
import { payPurchase } from "@/lib/entitlements";
import { findOrCreatePlayerByEmail } from "@/lib/players";
import { SUNSET_PASS_PRODUCT_ID } from "@/lib/payments";
import { generateMagicLinkToken, hashMagicLinkToken } from "@/lib/auth";
import { sendPurchaseDelivery } from "@/lib/email";

type Purchase = typeof purchases.$inferSelect;

export type FulfillResult =
  | { kind: "skipped"; reason: string }
  | { kind: "pending" }
  | { kind: "paid"; purchase: Purchase }
  | { kind: "already" };

const PRODUCTS = new Set([SUNSET_PASS_PRODUCT_ID, "tip"]);

/** Link de entrega: o mesmo magic link do login, mas vale 7 dias. */
export const DELIVERY_LINK_DAYS = 7;

async function resolvePlayerId(session: Stripe.Checkout.Session): Promise<string | null> {
  const fromMeta = session.metadata?.playerId;
  if (fromMeta) {
    const [p] = await db.select({ id: players.id }).from(players).where(eq(players.id, fromMeta)).limit(1);
    if (p) return p.id;
  }
  const email = session.customer_details?.email || session.customer_email;
  if (!email) return null;
  const player = await findOrCreatePlayerByEmail(email);
  return player.id;
}

/**
 * Checkout da Stripe concluído (completed ou async_payment_succeeded): garante a linha da
 * compra (uma por sessão, índice único) e, se o pagamento entrou, marca paga e concede o
 * Pass numa transação. Idempotente: reentrega ou o par completed+async não duplica nada.
 * Erro de banco propaga (o webhook responde 500 e a Stripe tenta de novo).
 */
export async function fulfillStripeCheckout(
  session: Stripe.Checkout.Session,
  rawEvent: unknown,
  opts: { paid: boolean },
): Promise<FulfillResult> {
  const product = session.metadata?.product;
  if (!product || !PRODUCTS.has(product)) return { kind: "skipped", reason: `unknown product ${product}` };
  const checkoutId = session.id;
  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;

  const [existing] = await db
    .select({ id: purchases.id })
    .from(purchases)
    .where(eq(purchases.stripeCheckoutId, checkoutId))
    .limit(1);

  if (!existing) {
    const playerId = await resolvePlayerId(session);
    if (!playerId) return { kind: "skipped", reason: "no email" };
    await db
      .insert(purchases)
      .values({
        playerId,
        product,
        provider: "stripe",
        currency: (session.currency || "usd").toUpperCase(),
        amountCents: session.amount_total ?? 0,
        stripeCheckoutId: checkoutId,
        stripePaymentIntentId: paymentIntentId,
        status: "pending",
        rawEvent,
      })
      .onConflictDoNothing({ target: purchases.stripeCheckoutId });
  }

  if (!opts.paid) {
    await db
      .update(purchases)
      .set({ stripePaymentIntentId: paymentIntentId, rawEvent })
      .where(and(eq(purchases.stripeCheckoutId, checkoutId), eq(purchases.status, "pending")));
    return { kind: "pending" };
  }

  const purchase = await payPurchase(eq(purchases.stripeCheckoutId, checkoutId), {
    paidAt: new Date(),
    rawEvent,
    ...(paymentIntentId && { stripePaymentIntentId: paymentIntentId }),
  });
  return purchase ? { kind: "paid", purchase } : { kind: "already" };
}

/** E-mail "seu Pacote Fundador está ativo" com link de acesso de 7 dias. */
export async function sendDeliveryEmail(purchase: Purchase, lang: "pt" | "en"): Promise<void> {
  const [player] = await db.select().from(players).where(eq(players.id, purchase.playerId)).limit(1);
  if (!player) return;
  const token = generateMagicLinkToken();
  const expiresAt = new Date(Date.now() + DELIVERY_LINK_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(magicLinks).values({ playerId: player.id, token: hashMagicLinkToken(token), expiresAt });
  const siteUrl = process.env.SITE_URL || "https://playsunsetpark.com";
  const url = `${siteUrl}/api/auth/magic-link/verify?token=${token}`;
  await sendPurchaseDelivery({
    to: player.email,
    url,
    founderNumber: purchase.founderNumber,
    lang,
    days: DELIVERY_LINK_DAYS,
    siteUrl,
  });
}
