import { and, eq, min, sql } from "drizzle-orm";
import { db } from "./index";
import { bestTimes, levels } from "./schema";

export async function bestTimeBySlug(slug: string, playerCount: number): Promise<number | null> {
  const [row] = await db
    .select({ ms: min(bestTimes.timeMs) })
    .from(bestTimes)
    .innerJoin(levels, eq(levels.id, bestTimes.levelId))
    .where(and(eq(levels.slug, slug), eq(bestTimes.playerCount, playerCount)));
  return row?.ms ?? null;
}

/** Grava o tempo só se bater o recorde de (fase, jogadores). */
export async function insertTimeBySlug(slug: string, playerCount: number, timeMs: number) {
  const [level] = await db.select({ id: levels.id }).from(levels).where(eq(levels.slug, slug));
  if (!level) return;
  await db
    .insert(bestTimes)
    .values({ levelId: level.id, playerCount, timeMs })
    .onConflictDoUpdate({
      target: [bestTimes.levelId, bestTimes.playerCount],
      set: { timeMs: sql`excluded.time_ms`, createdAt: sql`now()` },
      setWhere: sql`excluded.time_ms < ${bestTimes.timeMs}`,
    });
}
