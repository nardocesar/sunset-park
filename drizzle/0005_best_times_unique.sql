-- antes do índice único: fica só o melhor tempo (o mais antigo em empate) de cada (fase, jogadores)
DELETE FROM "best_times" WHERE "id" IN (
  SELECT "id" FROM (
    SELECT "id", ROW_NUMBER() OVER (PARTITION BY "level_id", "player_count" ORDER BY "time_ms", "id") AS "rank"
    FROM "best_times"
  ) ranked WHERE "rank" > 1
);--> statement-breakpoint
CREATE UNIQUE INDEX "best_times_level_players_idx" ON "best_times" USING btree ("level_id","player_count");
