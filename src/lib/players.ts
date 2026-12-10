import { db } from "@/db";
import { players } from "@/db/schema";
import { eq } from "drizzle-orm";
import { customAlphabet } from "nanoid";

const nanoid = customAlphabet("0123456789ABCDEFGHJKMNPQRSTVWXYZabcdefghjkmnpqrstvwxyz", 10);

/**
 * Find or create a player by email address.
 * Used for guest checkout - creates a player account with the payment email.
 */
export async function findOrCreatePlayerByEmail(email: string): Promise<{ id: string; email: string }> {
  // Normalize email
  const normalizedEmail = email.toLowerCase().trim();

  // Try to find existing player
  const [existingPlayer] = await db
    .select({ id: players.id, email: players.email })
    .from(players)
    .where(eq(players.email, normalizedEmail))
    .limit(1);

  if (existingPlayer) {
    return existingPlayer;
  }

  // Create new player
  const [newPlayer] = await db
    .insert(players)
    .values({
      email: normalizedEmail,
      createdAt: new Date(),
    })
    .returning({ id: players.id, email: players.email });

  return newPlayer;
}
