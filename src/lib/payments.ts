// Payment provider configuration and pricing

export const SUNSET_PASS_PRODUCT_ID = "sunset_pass";

export type PaymentProvider = "abacatepay" | "stripe";
export type Currency = "BRL" | "USD";

export interface PaymentConfig {
  provider: PaymentProvider;
  currency: Currency;
  priceCents: number;
}

// Pricing configuration - single source of truth
export const PRICING = {
  sunset_pass: {
    BRL: 990, // R$ 9,90 (was R$ 24,90 in the original context, but the code shows 990)
    USD: 499, // US$ 4,99
  },
} as const;

// Get price for a product in a given currency
export function getPrice(product: string, currency: Currency): number {
  if (product === SUNSET_PASS_PRODUCT_ID) {
    return PRICING.sunset_pass[currency];
  }
  throw new Error(`Unknown product: ${product}`);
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
  // Try Cloudflare header
  const cfCountry = headers.get("cf-ipcountry");
  if (cfCountry && cfCountry !== "XX") {
    return cfCountry;
  }

  // Try Vercel header
  const vercelCountry = headers.get("x-vercel-ip-country");
  if (vercelCountry) {
    return vercelCountry;
  }

  // Try Accept-Language as fallback
  const acceptLanguage = headers.get("accept-language");
  if (acceptLanguage) {
    const lang = acceptLanguage.split(",")[0].toLowerCase();
    if (lang.startsWith("pt-br") || lang.startsWith("pt_br")) {
      return "BR";
    }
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
      priceCents: getPrice(SUNSET_PASS_PRODUCT_ID, currency),
    };
  }

  // Default routing: Brazil → AbacatePay, rest → Stripe
  if (isBrazil && isProviderEnabled("abacatepay")) {
    return {
      provider: "abacatepay",
      currency: "BRL",
      priceCents: getPrice(SUNSET_PASS_PRODUCT_ID, "BRL"),
    };
  }

  if (isProviderEnabled("stripe")) {
    return {
      provider: "stripe",
      currency: "USD",
      priceCents: getPrice(SUNSET_PASS_PRODUCT_ID, "USD"),
    };
  }

  // Fallback to AbacatePay if Stripe is not available
  if (isProviderEnabled("abacatepay")) {
    return {
      provider: "abacatepay",
      currency: "BRL",
      priceCents: getPrice(SUNSET_PASS_PRODUCT_ID, "BRL"),
    };
  }

  // This should not happen if paymentsEnabled() is checked first
  throw new Error("No payment provider is enabled");
}
