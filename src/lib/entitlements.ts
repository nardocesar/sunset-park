import { and, eq, inArray } from "drizzle-orm";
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

/** Tem alguma compra do Pass paga. */
export async function hasSunsetPass(playerId: string): Promise<boolean> {
  const rows = await db
    .select({ id: purchases.id })
    .from(purchases)
    .where(
      and(
        eq(purchases.playerId, playerId),
        eq(purchases.product, SUNSET_PASS_PRODUCT_ID),
        eq(purchases.status, "paid"),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function grantSunsetPass(playerId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .insert(playerCosmetics)
      .values(SUNSET_PASS_COSMETICS.map((cosmeticId) => ({ playerId, cosmeticId })))
      .onConflictDoNothing();
    await tx
      .insert(playerEquipped)
      .values({ playerId, hat: "hat_sheriff", trail: null, badge: true })
      .onConflictDoUpdate({ target: playerEquipped.playerId, set: { badge: true } });
  });
}

/**
 * Tira o Pass de quem teve o pagamento desfeito, a menos que tenha outra compra paga.
 * Chame depois de mudar o status da compra (o status novo já não é "paid").
 */
export async function revokeSunsetPass(playerId: string): Promise<boolean> {
  if (await hasSunsetPass(playerId)) return false;
  await db.transaction(async (tx) => {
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
  });
  return true;
}
