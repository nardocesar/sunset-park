-- antes do índice único: fica só a linha mais antiga de cada (jogador, cosmético)
DELETE FROM "player_cosmetics" WHERE "id" IN (
  SELECT "id" FROM (
    SELECT "id", ROW_NUMBER() OVER (PARTITION BY "player_id", "cosmetic_id" ORDER BY "granted_at", "id") AS "rank"
    FROM "player_cosmetics"
  ) ranked WHERE "rank" > 1
);--> statement-breakpoint
CREATE UNIQUE INDEX "player_cosmetics_player_cosmetic_idx" ON "player_cosmetics" USING btree ("player_id","cosmetic_id");