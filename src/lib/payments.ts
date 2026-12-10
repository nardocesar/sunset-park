// Payment provider configuration and pricing

export const SUNSET_PASS_PRODUCT_ID = "sunset_pass";

export type PaymentProvider = "abacatepay" | "stripe";
export type Currency = "BRL" | "USD";

export interface PaymentConfig {
  provider: PaymentProvider;
  currency: Currency;
  priceCents: number;
}

// Founder Pack configuration
export const FOUNDER_DEADLINE = new Date("2026-12-20T23:59:59-03:00");
export const FOUNDER_CAP = 100;

// Pricing configuration - single source of truth
export const PRICING = {
  founder: {
    BRL: 1490, // R$ 14,90
    USD: 399,  // US$ 3,99
  },
  regular: {
    BRL: 2490, // R$ 24,90
    USD: 699,  // US$ 6,99
  },
  tips: {
    BRL: [500, 1000, 2500], // R$ 5, 10, 25
    USD: [200, 500, 1000],  // US$ 2, 5, 10
  },
} as const;

// Check if founder pricing is still available
export function isFounderOpen(now: Date, paidCount: number): boolean {
  return now < FOUNDER_DEADLINE && paidCount < FOUNDER_CAP;
}

// Get price for a product in a given currency
export function getPrice(product: string, currency: Currency, paidCount: number, now: Date = new Date()): number {
  if (product === SUNSET_PASS_PRODUCT_ID) {
    const tier = isFounderOpen(now, paidCount) ? "founder" : "regular";
    return PRICING[tier][currency];
  }
  if (product === "tip") {
    // Tips don't have a fixed price - validated separately
    throw new Error("Tips require an explicit amountCents");
  }
  throw new Error(`Unknown product: ${product}`);
}

// Validate tip amount
export function isValidTipAmount(amountCents: number, currency: Currency): boolean {
  const validAmounts = PRICING.tips[currency] as readonly number[];
  return validAmounts.includes(amountCents);
}

// Check if a payment provider is enabled
export function isProviderEnabled(provider: PaymentProvider): boolean {
  if (provider === "abacatepay") {
    return Boolean(process.env.ABACATEPAY_API_KEY);
  }
  if (provider === "stripe") {
    return Boolean(process.env.STRIPE_SECRET_KEY);
  }
  return false;
}

// Check if any payment provider is enabled
export function paymentsEnabled(): boolean {
  return isProviderEnabled("abacatepay") || isProviderEnabled("stripe");
}

// Detect country from request headers (Cloudflare, Vercel, etc.)
export function detectCountryFromHeaders(headers: Headers): string | null {
  // Try Cloudflare header (if behind Cloudflare)
  const cfCountry = headers.get("cf-ipcountry");
  if (cfCountry && cfCountry !== "XX") {
    return cfCountry;
  }

  // Try Vercel header (if on Vercel)
  const vercelCountry = headers.get("x-vercel-ip-country");
  if (vercelCountry) {
    return vercelCountry;
  }

  // Fallback to Accept-Language header (most reliable on Railway)
  // Parse first language tag: "pt-BR,pt;q=0.9,en;q=0.8" -> "pt-BR"
  const acceptLanguage = headers.get("accept-language");
  if (acceptLanguage) {
    const primaryLang = acceptLanguage.split(",")[0].trim().toLowerCase();
    
    // Match Portuguese in any form (pt-br, pt_br, pt-BR, pt) -> Brazil
    if (primaryLang.startsWith("pt-br") || primaryLang.startsWith("pt_br") || primaryLang === "pt") {
      return "BR";
    }
    
    // All other languages -> international (null will trigger Stripe)
  }

  return null;
}

// Determine which payment provider to use based on country
export function getPaymentConfig(country: string | null, preferredProvider?: PaymentProvider): PaymentConfig {
  const isBrazil = country === "BR";

  // If preferred provider is specified and enabled, use it
  if (preferredProvider && isProviderEnabled(preferredProvider)) {
    const currency = preferredProvider === "abacatepay" ? "BRL" : "USD";
    return {
      provider: preferredProvider,
      currency,
      priceCents: getPrice(SUNSET_PASS_PRODUCT_ID, currency, 0), // Pass 0 for paidCount in legacy code
    };
  }

  // Default routing: Brazil → AbacatePay, rest → Stripe
  if (isBrazil && isProviderEnabled("abacatepay")) {
    return {
      provider: "abacatepay",
      currency: "BRL",
      priceCents: getPrice(SUNSET_PASS_PRODUCT_ID, "BRL", 0), // Pass 0 for paidCount in legacy code
    };
  }

  if (isProviderEnabled("stripe")) {
    return {
      provider: "stripe",
      currency: "USD",
      priceCents: getPrice(SUNSET_PASS_PRODUCT_ID, "USD", 0), // Pass 0 for paidCount in legacy code
    };
  }

  // Fallback to AbacatePay if Stripe is not available
  if (isProviderEnabled("abacatepay")) {
    return {
      provider: "abacatepay",
      currency: "BRL",
      priceCents: getPrice(SUNSET_PASS_PRODUCT_ID, "BRL", 0), // Pass 0 for paidCount in legacy code
    };
  }

  // This should not happen if paymentsEnabled() is checked first
  throw new Error("No payment provider is enabled");
}
