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
import { and, eq, sql } from "drizzle-orm";
import { trackEvent } from "@/lib/analytics";
import { verifySessionToken } from "@/lib/auth";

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
    const { product, amountCents, placement, method } = body;

    // Validate product
    if (product !== SUNSET_PASS_PRODUCT_ID && product !== "tip") {
      return NextResponse.json({ error: "Invalid product" }, { status: 400 });
    }

    // Detect country and currency using the same detection as the page
    const country = detectCountryFromHeaders(req.headers);
    const isBrazil = country === "BR";
    const hasStripePix = process.env.STRIPE_PIX_BR === "1";
    
    // Currency: BR + STRIPE_PIX_BR=1 -> BRL, otherwise USD
    const currency: Currency = isBrazil && hasStripePix ? "BRL" : "USD";

    // Validate method matches currency
    if (method && method !== "pix" && method !== "card") {
      return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
    }

    // Get current paid count for founder pricing (count only paid sunset_pass purchases)
    const [countResult] = await db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(purchases)
      .where(and(eq(purchases.product, SUNSET_PASS_PRODUCT_ID), eq(purchases.status, "paid")));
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

    // Check if user is logged in
    const sessionCookie = req.cookies.get("session");
    const userSession = sessionCookie ? verifySessionToken(sessionCookie.value) : null;
    const playerId = userSession?.playerId;

    // Create Stripe checkout session
    const stripeSession = await createCheckoutSession({
      currency,
      amountCents: priceCents,
      product,
      successUrl: `${siteUrl}/obrigado?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${siteUrl}/apoie?cancel=1`,
      metadata: {
        product,
        guest: "1",
        placement: typeof placement === "string" ? placement.slice(0, 40) : "unknown",
        lang: (req.headers.get("accept-language") || "").toLowerCase().startsWith("pt") ? "pt" : "en",
        ...(playerId && { playerId: String(playerId) }),
      },
      // Pix só com BRL (BR + STRIPE_PIX_BR=1); gorjeta usa a configuração padrão
      paymentMethod: product === "tip" ? undefined : method === "pix" && currency !== "BRL" ? "card" : method,
    });

    // Track checkout started
    await trackEvent("checkout_started", req, {
      product,
      provider: "stripe",
      currency,
      amountCents: priceCents,
      guest: true,
      placement: placement || "unknown",
    });

    return NextResponse.json({ checkoutUrl: stripeSession.url });
  } catch (error) {
    console.error("Guest checkout error:", error);
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
