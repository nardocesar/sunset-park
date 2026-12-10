// Webhook da Stripe contra um Postgres real em memória (PGlite) com as migrations do repo.
import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";

const h = vi.hoisted(() => ({ db: null as unknown, event: null as unknown }));

vi.mock("@/db", () => ({
  get db() {
    return h.db;
  },
}));
vi.mock("@/lib/stripe", () => ({
  constructWebhookEvent: () => h.event,
}));
const sent: { to: string; subject: string; text: string }[] = [];
vi.mock("@/lib/email", async (orig) => {
  const real = await orig<typeof import("@/lib/email")>();
  return {
    ...real,
    sendEmail: async () => {},
    sendOwnerNotification: async () => {},
    sendPurchaseDelivery: async (p: { to: string; url: string; founderNumber: number | null }) => {
      sent.push({ to: p.to, subject: "delivery", text: `${p.url} #${p.founderNumber}` });
    },
  };
});
const tracked: string[] = [];
vi.mock("@/lib/analytics", () => ({ trackEvent: async (e: string) => void tracked.push(e) }));

const { purchases, players, playerCosmetics, magicLinks } = schema;
type DB = ReturnType<typeof drizzle<typeof schema>>;
let db: DB;

beforeAll(async () => {
  const client = new PGlite();
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  h.db = db;
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
});

beforeEach(async () => {
  await db.delete(magicLinks);
  await db.delete(playerCosmetics);
  await db.delete(schema.playerEquipped);
  await db.delete(purchases);
  await db.delete(players);
  sent.length = 0;
  tracked.length = 0;
});

let seq = 0;
function session(over: Record<string, unknown> = {}) {
  seq++;
  return {
    id: `cs_test_${seq}`,
    object: "checkout.session",
    payment_status: "paid",
    payment_intent: `pi_test_${seq}`,
    currency: "usd",
    amount_total: 399,
    customer_details: { email: "Buyer@Example.com" },
    metadata: { product: "sunset_pass", guest: "1", lang: "en" },
    ...over,
  };
}

async function deliver(type: string, object: unknown) {
  h.event = { id: `evt_${++seq}`, type, data: { object } };
  const { POST } = await import("./route");
  const req = new Request("http://localhost/api/webhooks/stripe", {
    method: "POST",
    headers: { "stripe-signature": "t=1,v1=x" },
    body: "{}",
  });
  // NextRequest só usa headers/text aqui
  return POST(req as never);
}

const rows = () => db.select().from(purchases);
const cosmetics = (playerId: string) => db.select().from(playerCosmetics).where(eq(playerCosmetics.playerId, playerId));

describe("Stripe webhook - guest checkout", () => {
  it("401 without signature", async () => {
    const { POST } = await import("./route");
    const res = await POST(new Request("http://x", { method: "POST", body: "{}" }) as never);
    expect(res.status).toBe(401);
  });

  it("new email: creates player, purchase, grants Pass, founder #1, delivery email with 7-day link", async () => {
    const res = await deliver("checkout.session.completed", session());
    expect(res.status).toBe(200);
    const [p] = await rows();
    expect(p.status).toBe("paid");
    expect(p.amountCents).toBe(399);
    expect(p.currency).toBe("USD");
    expect(p.founderNumber).toBe(1);
    const [player] = await db.select().from(players);
    expect(player.email).toBe("buyer@example.com");
    expect((await cosmetics(player.id)).length).toBe(6);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("buyer@example.com");
    const [link] = await db.select().from(magicLinks);
    const days = (link.expiresAt.getTime() - Date.now()) / 86400000;
    expect(days).toBeGreaterThan(6.9);
    expect(tracked).toContain("pass_paid");
  });

  it("existing email: reuses the player", async () => {
    const [existing] = await db.insert(players).values({ email: "buyer@example.com" }).returning();
    await deliver("checkout.session.completed", session());
    const all = await db.select().from(players);
    expect(all).toHaveLength(1);
    const [p] = await rows();
    expect(p.playerId).toBe(existing.id);
    expect((await cosmetics(existing.id)).length).toBe(6);
  });

  it("duplicate delivery does not duplicate purchase, founder number or email", async () => {
    const s = session();
    await deliver("checkout.session.completed", s);
    await deliver("checkout.session.completed", s);
    expect(await rows()).toHaveLength(1);
    expect(sent).toHaveLength(1);
    const s2 = session();
    await deliver("checkout.session.completed", s2);
    const numbers = (await rows()).map((r) => r.founderNumber).sort();
    expect(numbers).toEqual([1, 2]);
  });

  it("Pix: completed unpaid then async_payment_succeeded grants once", async () => {
    const s = session({ payment_status: "unpaid", currency: "brl", amount_total: 1490 });
    await deliver("checkout.session.completed", s);
    let [p] = await rows();
    expect(p.status).toBe("pending");
    expect(sent).toHaveLength(0);
    await deliver("checkout.session.async_payment_succeeded", { ...s, payment_status: "paid" });
    await deliver("checkout.session.async_payment_succeeded", { ...s, payment_status: "paid" });
    const all = await rows();
    expect(all).toHaveLength(1);
    [p] = all;
    expect(p.status).toBe("paid");
    expect(p.currency).toBe("BRL");
    expect(p.amountCents).toBe(1490);
    expect(p.founderNumber).toBe(1);
    expect(sent).toHaveLength(1);
  });

  it("refund revokes the Pass", async () => {
    const s = session();
    await deliver("checkout.session.completed", s);
    const [p] = await rows();
    await deliver("charge.refunded", { id: "ch_1", payment_intent: s.payment_intent, refunded: true });
    const [after] = await rows();
    expect(after.status).toBe("refunded");
    expect(await cosmetics(p.playerId)).toHaveLength(0);
  });

  it("tip: records paid tip without cosmetics, founder number or delivery email", async () => {
    await deliver("checkout.session.completed", session({ amount_total: 500, metadata: { product: "tip", guest: "1" } }));
    const [p] = await rows();
    expect(p.product).toBe("tip");
    expect(p.status).toBe("paid");
    expect(p.founderNumber).toBeNull();
    expect(await cosmetics(p.playerId)).toHaveLength(0);
    expect(sent).toHaveLength(0);
    expect(tracked).toContain("tip_paid");
  });

  it("no email: 200 and nothing created", async () => {
    const res = await deliver("checkout.session.completed", session({ customer_details: null }));
    expect(res.status).toBe(200);
    expect(await rows()).toHaveLength(0);
  });

  it("logged-in pending purchase is paid in place", async () => {
    const [pl] = await db.insert(players).values({ email: "me@example.com" }).returning();
    const s = session({ metadata: { product: "sunset_pass", playerId: pl.id } });
    await db.insert(purchases).values({
      playerId: pl.id, product: "sunset_pass", provider: "stripe", currency: "USD",
      stripeCheckoutId: s.id, status: "pending", amountCents: 399,
    });
    await deliver("checkout.session.completed", s);
    const all = await rows();
    expect(all).toHaveLength(1);
    expect(all[0].status).toBe("paid");
    expect(all[0].playerId).toBe(pl.id);
  });
});
