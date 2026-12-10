import { NextRequest, NextResponse } from "next/server";
import { createCheckoutSession } from "@/lib/stripe";
import {
  paymentsEnabled,
  detectCountryFromHeaders,
  SUNSET_PASS_PRODUCT_ID,
  getPrice,
  isValidTipAmount,
  PRICING,
  type Currency,
} from "@/lib/payments";
import { ipLimiter } from "@/lib/requestGuard";
import { db } from "@/db";
import { purchases } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";

const checkoutLimiter = ipLimiter(600_000, 10); // 10 checkouts per 10 minutes per IP

export async function POST(req: NextRequest) {
  if (!paymentsEnabled()) {
    return NextResponse.json({ error: "Payments are disabled" }, { status: 503 });
  }

  // Rate limit by IP
  if (!checkoutLimiter(req.headers)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const { product, amountCents, placement } = body;

    // Validate product
    if (product !== SUNSET_PASS_PRODUCT_ID && product !== "tip") {
      return NextResponse.json({ error: "Invalid product" }, { status: 400 });
    }

    // Detect country and currency
    const country = detectCountryFromHeaders(req.headers);
    const isBrazil = country === "BR";
    const hasStripePix = process.env.STRIPE_PIX_BR === "1";
    
    // Currency: BR + STRIPE_PIX_BR=1 -> BRL, otherwise USD
    const currency: Currency = isBrazil && hasStripePix ? "BRL" : "USD";

    // Get current paid count for founder pricing
    const [countResult] = await db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(purchases)
      .where(eq(purchases.product, SUNSET_PASS_PRODUCT_ID));
    const paidCount = countResult?.count || 0;

    // Calculate price
    let priceCents: number;
    if (product === "tip") {
      // Tip: validate the amount
      if (!amountCents || !isValidTipAmount(amountCents, currency)) {
        const validAmounts = PRICING.tips[currency];
        return NextResponse.json(
          { error: `Invalid tip amount. Valid amounts: ${validAmounts.join(", ")}` },
          { status: 400 }
        );
      }
      priceCents = amountCents;
    } else {
      // Sunset Pass: get current price
      priceCents = getPrice(product, currency, paidCount);
    }

    const siteUrl = process.env.SITE_URL || "http://localhost:3000";

    // Create Stripe checkout session
    const session = await createCheckoutSession({
      currency,
      amountCents: priceCents,
      product,
      successUrl: `${siteUrl}/obrigado?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${siteUrl}/apoie?cancel=1`,
      metadata: {
        product,
        guest: "1",
        placement: placement || "unknown",
      },
    });

    // Track checkout started
    await trackEvent("checkout_started", undefined, {
      product,
      provider: "stripe",
      currency,
      amountCents: priceCents,
      guest: true,
      placement: placement || "unknown",
    });

    return NextResponse.json({ checkoutUrl: session.url });
  } catch (error) {
    console.error("Guest checkout error:", error);
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
