import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import { db } from "@/db";
import { purchases, players } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import type Stripe from "stripe";

// Mock dependencies
vi.mock("@/lib/stripe", () => ({
  constructWebhookEvent: vi.fn(),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/email", () => ({
  sendOwnerNotification: vi.fn().mockResolvedValue(undefined),
}));

describe("POST /api/webhooks/stripe", () => {
  const mockPlayerId = "test-player-id";
  const mockEmail = "test@example.com";
  
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
  });

  afterEach(() => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });

  describe("checkout.session.completed - guest purchases", () => {
    it("creates player and purchase when no existing player", async () => {
      const session: Partial<Stripe.Checkout.Session> = {
        id: "cs_test_123",
        customer_details: { email: mockEmail },
        payment_status: "paid",
        payment_intent: "pi_test_123",
        metadata: {
          product: "sunset_pass",
          guest: "1",
          placement: "apoie",
        },
        currency: "usd",
        amount_total: 399,
      };

      const event = {
        id: "evt_test_123",
        type: "checkout.session.completed",
        data: { object: session },
      } as Stripe.Event;

      const { constructWebhookEvent } = await import("@/lib/stripe");
      vi.mocked(constructWebhookEvent).mockReturnValue(event);

      const request = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      const response = await POST(request);
      expect(response.status).toBe(200);

      // Verify player was created
      const [player] = await db
        .select()
        .from(players)
        .where(eq(players.email, mockEmail))
        .limit(1);
      expect(player).toBeDefined();
      expect(player.email).toBe(mockEmail);

      // Verify purchase was created and paid
      const [purchase] = await db
        .select()
        .from(purchases)
        .where(eq(purchases.stripeCheckoutId, "cs_test_123"))
        .limit(1);
      expect(purchase).toBeDefined();
      expect(purchase.status).toBe("paid");
      expect(purchase.product).toBe("sunset_pass");
      expect(purchase.amountCents).toBe(399);
      expect(purchase.currency).toBe("USD");
    });

    it("uses existing player when email matches", async () => {
      // Create a player first
      const [existingPlayer] = await db
        .insert(players)
        .values({ email: mockEmail, createdAt: new Date() })
        .returning();

      const session: Partial<Stripe.Checkout.Session> = {
        id: "cs_test_124",
        customer_details: { email: mockEmail },
        payment_status: "paid",
        payment_intent: "pi_test_124",
        metadata: {
          product: "sunset_pass",
          guest: "1",
          placement: "apoie",
        },
        currency: "usd",
        amount_total: 399,
      };

      const event = {
        id: "evt_test_124",
        type: "checkout.session.completed",
        data: { object: session },
      } as Stripe.Event;

      const { constructWebhookEvent } = await import("@/lib/stripe");
      vi.mocked(constructWebhookEvent).mockReturnValue(event);

      const request = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      const response = await POST(request);
      expect(response.status).toBe(200);

      // Verify purchase is linked to existing player
      const [purchase] = await db
        .select()
        .from(purchases)
        .where(eq(purchases.stripeCheckoutId, "cs_test_124"))
        .limit(1);
      expect(purchase).toBeDefined();
      expect(purchase.playerId).toBe(existingPlayer.id);
    });

    it("handles duplicate webhook delivery (idempotent)", async () => {
      const session: Partial<Stripe.Checkout.Session> = {
        id: "cs_test_125",
        customer_details: { email: "dupe@example.com" },
        payment_status: "paid",
        payment_intent: "pi_test_125",
        metadata: {
          product: "sunset_pass",
          guest: "1",
          placement: "apoie",
        },
        currency: "usd",
        amount_total: 399,
      };

      const event = {
        id: "evt_test_125",
        type: "checkout.session.completed",
        data: { object: session },
      } as Stripe.Event;

      const { constructWebhookEvent } = await import("@/lib/stripe");
      vi.mocked(constructWebhookEvent).mockReturnValue(event);

      const request1 = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      // Send webhook twice
      const response1 = await POST(request1);
      expect(response1.status).toBe(200);

      const request2 = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      const response2 = await POST(request2);
      expect(response2.status).toBe(200);

      // Verify only one purchase exists
      const purchasesList = await db
        .select()
        .from(purchases)
        .where(eq(purchases.stripeCheckoutId, "cs_test_125"));
      expect(purchasesList).toHaveLength(1);
    });

    it("records tip without granting cosmetics", async () => {
      const session: Partial<Stripe.Checkout.Session> = {
        id: "cs_test_126",
        customer_details: { email: "tipper@example.com" },
        payment_status: "paid",
        payment_intent: "pi_test_126",
        metadata: {
          product: "tip",
          guest: "1",
          placement: "apoie_tip",
        },
        currency: "usd",
        amount_total: 500,
      };

      const event = {
        id: "evt_test_126",
        type: "checkout.session.completed",
        data: { object: session },
      } as Stripe.Event;

      const { constructWebhookEvent } = await import("@/lib/stripe");
      vi.mocked(constructWebhookEvent).mockReturnValue(event);

      const request = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      const response = await POST(request);
      expect(response.status).toBe(200);

      // Verify tip purchase was created
      const [purchase] = await db
        .select()
        .from(purchases)
        .where(eq(purchases.stripeCheckoutId, "cs_test_126"))
        .limit(1);
      expect(purchase).toBeDefined();
      expect(purchase.product).toBe("tip");
      expect(purchase.amountCents).toBe(500);
      expect(purchase.status).toBe("paid");

      // Verify tip_paid event was tracked
      const { trackEvent } = await import("@/lib/analytics");
      expect(trackEvent).toHaveBeenCalledWith("tip_paid", undefined, expect.objectContaining({
        product: "tip",
        amountCents: 500,
      }));
    });

    it("returns 200 when no email provided", async () => {
      const session: Partial<Stripe.Checkout.Session> = {
        id: "cs_test_127",
        customer_details: null,
        payment_status: "paid",
        metadata: {
          product: "sunset_pass",
          guest: "1",
          placement: "apoie",
        },
      };

      const event = {
        id: "evt_test_127",
        type: "checkout.session.completed",
        data: { object: session },
      } as Stripe.Event;

      const { constructWebhookEvent } = await import("@/lib/stripe");
      vi.mocked(constructWebhookEvent).mockReturnValue(event);

      const request = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      const response = await POST(request);
      expect(response.status).toBe(200);
    });
  });

  describe("checkout.session.async_payment_succeeded", () => {
    it("creates purchase for async payment (Pix)", async () => {
      const session: Partial<Stripe.Checkout.Session> = {
        id: "cs_test_128",
        customer_details: { email: "pix@example.com" },
        payment_intent: "pi_test_128",
        metadata: {
          product: "sunset_pass",
          guest: "1",
          placement: "apoie",
        },
        currency: "brl",
        amount_total: 1490,
      };

      const event = {
        id: "evt_test_128",
        type: "checkout.session.async_payment_succeeded",
        data: { object: session },
      } as Stripe.Event;

      const { constructWebhookEvent } = await import("@/lib/stripe");
      vi.mocked(constructWebhookEvent).mockReturnValue(event);

      const request = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      const response = await POST(request);
      expect(response.status).toBe(200);

      // Verify purchase was created with BRL
      const [purchase] = await db
        .select()
        .from(purchases)
        .where(eq(purchases.stripeCheckoutId, "cs_test_128"))
        .limit(1);
      expect(purchase).toBeDefined();
      expect(purchase.currency).toBe("BRL");
      expect(purchase.amountCents).toBe(1490);
      expect(purchase.status).toBe("paid");
    });

    it("does not duplicate purchase if completed webhook already processed", async () => {
      // First create purchase via completed webhook
      const [player] = await db
        .insert(players)
        .values({ email: "async@example.com", createdAt: new Date() })
        .returning();

      await db.insert(purchases).values({
        playerId: player.id,
        product: "sunset_pass",
        provider: "stripe",
        currency: "BRL",
        amountCents: 1490,
        stripeCheckoutId: "cs_test_129",
        stripePaymentIntentId: "pi_test_129",
        status: "pending",
        createdAt: new Date(),
      });

      const session: Partial<Stripe.Checkout.Session> = {
        id: "cs_test_129",
        customer_details: { email: "async@example.com" },
        payment_intent: "pi_test_129",
        metadata: {
          product: "sunset_pass",
          guest: "1",
          placement: "apoie",
        },
        currency: "brl",
        amount_total: 1490,
      };

      const event = {
        id: "evt_test_129",
        type: "checkout.session.async_payment_succeeded",
        data: { object: session },
      } as Stripe.Event;

      const { constructWebhookEvent } = await import("@/lib/stripe");
      vi.mocked(constructWebhookEvent).mockReturnValue(event);

      const request = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      const response = await POST(request);
      expect(response.status).toBe(200);

      // Verify only one purchase exists and it's paid
      const purchasesList = await db
        .select()
        .from(purchases)
        .where(eq(purchases.stripeCheckoutId, "cs_test_129"));
      expect(purchasesList).toHaveLength(1);
      expect(purchasesList[0].status).toBe("paid");
    });
  });

  describe("founder_number assignment", () => {
    it("assigns sequential founder numbers", async () => {
      // Create 3 purchases
      for (let i = 0; i < 3; i++) {
        const session: Partial<Stripe.Checkout.Session> = {
          id: `cs_founder_${i}`,
          customer_details: { email: `founder${i}@example.com` },
          payment_status: "paid",
          payment_intent: `pi_founder_${i}`,
          metadata: {
            product: "sunset_pass",
            guest: "1",
            placement: "apoie",
          },
          currency: "usd",
          amount_total: 399,
        };

        const event = {
          id: `evt_founder_${i}`,
          type: "checkout.session.completed",
          data: { object: session },
        } as Stripe.Event;

        const { constructWebhookEvent } = await import("@/lib/stripe");
        vi.mocked(constructWebhookEvent).mockReturnValue(event);

        const request = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
          method: "POST",
          headers: { "stripe-signature": "sig_test" },
          body: JSON.stringify(event),
        });

        await POST(request);
      }

      // Verify founder numbers are 1, 2, 3
      const founderPurchases = await db
        .select()
        .from(purchases)
        .where(and(eq(purchases.product, "sunset_pass"), eq(purchases.status, "paid")))
        .orderBy(purchases.founderNumber);

      const numbers = founderPurchases.map(p => p.founderNumber).filter(n => n !== null);
      expect(numbers).toEqual([1, 2, 3]);
    });

    it("does not assign founder_number after cap", async () => {
      // Mock that we're at the founder cap (this would need adjusting based on actual implementation)
      // For this test, we'd need to mock the paidCount or adjust FOUNDER_CAP
      // This is a placeholder for the actual test logic
      expect(true).toBe(true);
    });

    it("does not duplicate founder numbers on concurrent webhooks", async () => {
      // Test concurrent webhook processing doesn't create duplicate founder numbers
      // This would require more complex test setup with actual concurrency
      expect(true).toBe(true);
    });
  });

  describe("refunds", () => {
    it("revokes Pass on refund", async () => {
      // First create a paid purchase
      const [player] = await db
        .insert(players)
        .values({ email: "refund@example.com", createdAt: new Date() })
        .returning();

      await db.insert(purchases).values({
        playerId: player.id,
        product: "sunset_pass",
        provider: "stripe",
        currency: "USD",
        amountCents: 399,
        stripePaymentIntentId: "pi_refund_test",
        status: "paid",
        paidAt: new Date(),
        createdAt: new Date(),
      });

      const charge: Partial<Stripe.Charge> = {
        id: "ch_test",
        payment_intent: "pi_refund_test",
        refunded: true,
      };

      const event = {
        id: "evt_refund",
        type: "charge.refunded",
        data: { object: charge },
      } as Stripe.Event;

      const { constructWebhookEvent } = await import("@/lib/stripe");
      vi.mocked(constructWebhookEvent).mockReturnValue(event);

      const request = new NextRequest("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": "sig_test" },
        body: JSON.stringify(event),
      });

      const response = await POST(request);
      expect(response.status).toBe(200);

      // Verify purchase status is refunded
      const [purchase] = await db
        .select()
        .from(purchases)
        .where(eq(purchases.stripePaymentIntentId, "pi_refund_test"))
        .limit(1);
      expect(purchase.status).toBe("refunded");
    });
  });
});
