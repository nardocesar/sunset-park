import { NextRequest, NextResponse } from "next/server";
import { getAbacateClient } from "@/lib/abacate";
import { createCheckoutSession } from "@/lib/stripe";
import {
  paymentsEnabled,
  getPaymentConfig,
  detectCountryFromHeaders,
  isProviderEnabled,
  SUNSET_PASS_PRODUCT_ID,
  getPrice,
  type PaymentProvider,
  type Currency,
} from "@/lib/payments";
import { verifySessionToken } from "@/lib/auth";
import { db } from "@/db";
import { players, purchases } from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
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
    .where(and(eq(purchases.playerId, player.id), eq(purchases.product, SUNSET_PASS_PRODUCT_ID), eq(purchases.status, "paid")))
    .limit(1);

  if (existingPurchase.length > 0) {
    return NextResponse.json({ error: "You already own the Sunset Pass" }, { status: 400 });
  }

  try {
    // Parse request body to get preferred provider (manual override)
    const body = await req.json().catch(() => ({}));
    const preferredProvider = body.provider as PaymentProvider | undefined;

    // If a specific provider is requested, verify it's enabled
    if (preferredProvider && !isProviderEnabled(preferredProvider)) {
      return NextResponse.json(
        { error: `Payment provider '${preferredProvider}' is not available` },
        { status: 400 }
      );
    }

    // Detect country and determine payment config
    const country = detectCountryFromHeaders(req.headers);
    const paymentConfig = getPaymentConfig(country, preferredProvider);

    // Get current paid count for founder pricing (count only paid sunset_pass purchases)
    const [countResult] = await db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(purchases)
      .where(and(eq(purchases.product, SUNSET_PASS_PRODUCT_ID), eq(purchases.status, "paid")));
    const paidCount = countResult?.count || 0;

    // Calculate the actual price based on current state
    const priceCents = getPrice(SUNSET_PASS_PRODUCT_ID, paymentConfig.currency as Currency, paidCount);

    const siteUrl = process.env.SITE_URL || "http://localhost:3000";

    if (paymentConfig.provider === "abacatepay") {
      // Create checkout via Abacate Pay
      const abacate = getAbacateClient();
      const response = await abacate.billing.create({
        frequency: "ONE_TIME",
        methods: ["PIX"],
        products: [
          {
            externalId: SUNSET_PASS_PRODUCT_ID,
            name: "Sunset Pass",
            description: "Chapéus, cores extras, rastro de poeira e número de Fundador / Hats, extra colors, dust trail and Founder number",
            quantity: 1,
            price: priceCents,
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
        product: SUNSET_PASS_PRODUCT_ID,
        provider: "abacatepay",
        currency: "BRL",
        abacateCheckoutId: response.data.id,
        status: "pending",
        amountCents: priceCents,
      });

      // Track checkout_started event
      await trackEvent("checkout_started", req, {
        product: SUNSET_PASS_PRODUCT_ID,
        provider: "abacatepay",
        currency: "BRL",
        amountCents: priceCents,
      });

      return NextResponse.json({
        checkoutUrl: response.data.url,
        checkoutId: response.data.id,
        provider: "abacatepay",
      });
    } else if (paymentConfig.provider === "stripe") {
      // Create checkout via Stripe
      const stripeSession = await createCheckoutSession({
        productName: "Sunset Pass",
        productDescription: "Exclusive hats, extra colors, dust trail, supporter badge and Founder number",
        priceCents: priceCents,
        currency: paymentConfig.currency,
        customerEmail: player.email,
        successUrl: `${siteUrl}/?checkout=success`,
        cancelUrl: `${siteUrl}/?checkout=cancel`,
        metadata: {
          playerId: player.id,
          product: SUNSET_PASS_PRODUCT_ID,
        },
      });

      // Create pending purchase record
      await db.insert(purchases).values({
        playerId: player.id,
        product: SUNSET_PASS_PRODUCT_ID,
        provider: "stripe",
        currency: paymentConfig.currency,
        stripeCheckoutId: stripeSession.id,
        status: "pending",
        amountCents: priceCents,
      });

      // Track checkout_started event
      await trackEvent("checkout_started", req, {
        product: SUNSET_PASS_PRODUCT_ID,
        provider: "stripe",
        currency: paymentConfig.currency,
        amountCents: priceCents,
      });

      return NextResponse.json({
        checkoutUrl: stripeSession.url,
        checkoutId: stripeSession.id,
        provider: "stripe",
      });
    }

    return NextResponse.json({ error: "Invalid payment provider" }, { status: 400 });
  } catch (error) {
    console.error("Checkout creation failed:", error);
    return NextResponse.json({ error: "Failed to create checkout" }, { status: 500 });
  }
}
