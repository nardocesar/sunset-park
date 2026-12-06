-- antes do índice único: fica só o melhor tempo (o mais antigo em empate) de cada (fase, jogadores)
DELETE FROM "best_times" a USING "best_times" b
WHERE a."level_id" = b."level_id" AND a."player_count" = b."player_count"
  AND (a."time_ms" > b."time_ms" OR (a."time_ms" = b."time_ms" AND a."id" > b."id"));--> statement-breakpoint
CREATE UNIQUE INDEX "best_times_level_players_idx" ON "best_times" USING btree ("level_id","player_count");
