import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { playerCosmetics, playerEquipped, purchases } from "@/db/schema";
import { SUNSET_PASS_PRODUCT_ID } from "@/lib/payments";

/** O que o Sunset Pass dá; reembolso ou contestação tira tudo de volta. */
export const SUNSET_PASS_COSMETICS = [
  "hat_sheriff",
  "hat_bandana",
  "hat_cowboy",
  "color_gold",
  "color_silver",
  "trail_dust",
] as const;

const PASS = new Set<string>(SUNSET_PASS_COSMETICS);

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Purchase = typeof purchases.$inferSelect;

/** Tem alguma compra do Pass paga. */
export async function hasSunsetPass(playerId: string, q: Tx | typeof db = db): Promise<boolean> {
  const rows = await q
    .select({ id: purchases.id })
    .from(purchases)
    .where(and(eq(purchases.playerId, playerId), eq(purchases.product, SUNSET_PASS_PRODUCT_ID), eq(purchases.status, "paid")))
    .limit(1);
  return rows.length > 0;
}

/** Concessão e revogação do mesmo jogador uma de cada vez (até o fim da transação). */
async function lockPlayer(tx: Tx, playerId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${playerId}))`);
}

async function grant(tx: Tx, playerId: string) {
  await tx
    .insert(playerCosmetics)
    .values(SUNSET_PASS_COSMETICS.map((cosmeticId) => ({ playerId, cosmeticId })))
    .onConflictDoNothing();
  await tx
    .insert(playerEquipped)
    .values({ playerId, hat: "hat_sheriff", trail: null, badge: true })
    .onConflictDoUpdate({ target: playerEquipped.playerId, set: { badge: true } });
}

async function revoke(tx: Tx, playerId: string) {
  await tx
    .delete(playerCosmetics)
    .where(and(eq(playerCosmetics.playerId, playerId), inArray(playerCosmetics.cosmeticId, [...SUNSET_PASS_COSMETICS])));
  const [equipped] = await tx.select().from(playerEquipped).where(eq(playerEquipped.playerId, playerId)).limit(1);
  if (equipped) {
    await tx
      .update(playerEquipped)
      .set({
        badge: false,
        hat: equipped.hat && PASS.has(equipped.hat) ? null : equipped.hat,
        trail: equipped.trail && PASS.has(equipped.trail) ? null : equipped.trail,
      })
      .where(eq(playerEquipped.playerId, playerId));
  }
}

/**
 * Marca como paga a compra de `match` que está em `from` e concede o Pass, tudo numa
 * transação: se a concessão falhar, o status volta e a reentrega do webhook tenta de novo.
 * Entrega repetida ou simultânea não acha a compra em `from` e não faz nada.
 */
export async function payPurchase(
  match: SQL,
  set: Partial<typeof purchases.$inferInsert>,
  from: "pending" | "disputed" = "pending",
): Promise<Purchase | undefined> {
  return db.transaction(async (tx) => {
    // Assign founder_number if this is a Sunset Pass and founder pack is still open
    const updateSet = { ...set, status: "paid" as const };
    
    // Check if this purchase needs a founder number (before the update)
    const [purchaseToCheck] = await tx
      .select()
      .from(purchases)
      .where(and(match, eq(purchases.status, from)))
      .limit(1);

    if (purchaseToCheck?.product === SUNSET_PASS_PRODUCT_ID && !purchaseToCheck.founderNumber) {
      const { isFounderOpen, FOUNDER_CAP, FOUNDER_DEADLINE } = await import("@/lib/payments");
      
      // Count current paid founders
      const [countResult] = await tx
        .select({ count: sql<number>`cast(count(*) as int)` })
        .from(purchases)
        .where(and(eq(purchases.product, SUNSET_PASS_PRODUCT_ID), eq(purchases.status, "paid")));
      const paidCount = countResult?.count || 0;

      if (isFounderOpen(new Date(), paidCount)) {
        // Advisory lock to prevent race conditions on founder_number assignment
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('founder_number'))`);
        
        // Get the next founder number
        const [maxResult] = await tx
          .select({ max: sql<number>`cast(coalesce(max(founder_number), 0) as int)` })
          .from(purchases);
        const nextNumber = (maxResult?.max || 0) + 1;
        
        if (nextNumber <= FOUNDER_CAP) {
          updateSet.founderNumber = nextNumber;
        }
      }
    }

    const [p] = await tx
      .update(purchases)
      .set(updateSet)
      .where(and(match, eq(purchases.status, from)))
      .returning();
    if (p?.product === SUNSET_PASS_PRODUCT_ID) {
      await lockPlayer(tx, p.playerId);
      await grant(tx, p.playerId);
    }
    return p;
  });
}

/**
 * Reembolso ou contestação: marca a compra paga de `match` e tira o Pass de quem não
 * tem outra compra paga, na mesma transação.
 */
export async function undoPurchase(
  match: SQL,
  status: "refunded" | "disputed",
  rawEvent: unknown,
): Promise<{ purchase: Purchase; revoked: boolean }[]> {
  return db.transaction(async (tx) => {
    const undone = await tx
      .update(purchases)
      .set({ status, rawEvent })
      .where(and(match, eq(purchases.status, "paid")))
      .returning();
    const out = [];
    for (const purchase of undone) {
      let revoked = false;
      if (purchase.product === SUNSET_PASS_PRODUCT_ID) {
        await lockPlayer(tx, purchase.playerId);
        revoked = !(await hasSunsetPass(purchase.playerId, tx));
        if (revoked) await revoke(tx, purchase.playerId);
      }
      out.push({ purchase, revoked });
    }
    return out;
  });
}
