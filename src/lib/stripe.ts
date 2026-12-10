import Stripe from "stripe";

// Initialize Stripe client (singleton)
let stripeClient: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!stripeClient) {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) {
      throw new Error("STRIPE_SECRET_KEY environment variable is not set");
    }
    stripeClient = new Stripe(apiKey, {
      apiVersion: "2026-11-18.endive",
      typescript: true,
    });
  }
  return stripeClient;
}

// Check if Stripe is enabled
export function stripeEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export interface CreateCheckoutSessionParams {
  productName?: string;
  productDescription?: string;
  priceCents?: number;
  currency: string;
  amountCents?: number;
  product?: string;
  customerEmail?: string;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
  paymentMethod?: "pix" | "card";
}

// Create a Stripe Checkout Session
export async function createCheckoutSession(params: CreateCheckoutSessionParams): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();

  // Support both old (productName/priceCents) and new (product/amountCents) formats
  const productName = params.productName || (params.product === "sunset_pass" ? "Sunset Pass" : params.product === "tip" ? "Tip" : "Product");
  const productDescription = params.productDescription || "";
  const amount = params.amountCents || params.priceCents || 0;

  const sessionData: Stripe.Checkout.SessionCreateParams = {
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: params.currency.toLowerCase(),
          product_data: {
            name: productName,
            ...(productDescription && { description: productDescription }),
          },
          unit_amount: amount,
        },
        quantity: 1,
      },
    ],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: params.metadata,
    payment_intent_data: {
      metadata: params.metadata,
    },
  };

  // Only set customer_email if provided (guest checkout may not have it)
  if (params.customerEmail) {
    sessionData.customer_email = params.customerEmail;
  }

  // Handle payment method restrictions
  if (params.paymentMethod === "pix") {
    // Only Pix (exclude card)
    sessionData.payment_method_types = ["customer_balance"];
    sessionData.payment_method_options = {
      customer_balance: {
        funding_type: "bank_transfer",
        bank_transfer: {
          type: "br_pix",
        },
      },
    };
  } else if (params.paymentMethod === "card") {
    // Only card (exclude Pix)
    sessionData.payment_method_types = ["card"];
  }
  // If no paymentMethod specified, use dashboard defaults (both Pix + card)

  const session = await stripe.checkout.sessions.create(sessionData);

  return session;
}

// Construct a Stripe webhook event from the raw body and signature
export function constructWebhookEvent(body: string, signature: string): Stripe.Event {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET environment variable is not set");
  }

  const stripe = getStripeClient();
  return stripe.webhooks.constructEvent(body, signature, webhookSecret);
}
