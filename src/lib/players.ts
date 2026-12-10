import { db } from "@/db";
import { players } from "@/db/schema";
import { eq } from "drizzle-orm";

/**
 * Find or create a player by email address.
 * Used for guest checkout - creates a player account with the payment email.
 * Uses onConflictDoNothing to handle race conditions, then re-reads.
 */
export async function findOrCreatePlayerByEmail(email: string): Promise<{ id: string; email: string }> {
  // Normalize email
  const normalizedEmail = email.toLowerCase().trim();

  // Try to insert, ignore conflicts (race condition with another webhook)
  await db
    .insert(players)
    .values({
      email: normalizedEmail,
      createdAt: new Date(),
    })
    .onConflictDoNothing();

  // Re-read to get the player (whether we just created it or it already existed)
  const [player] = await db
    .select({ id: players.id, email: players.email })
    .from(players)
    .where(eq(players.email, normalizedEmail))
    .limit(1);

  if (!player) {
    throw new Error(`Failed to create or find player for email ${normalizedEmail}`);
  }

  return player;
}
