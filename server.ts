import { createServer } from "node:http";
import next from "next";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db } from "./src/db";
import { bestTimeBySlug, insertTimeBySlug } from "./src/db/queries";
import { LEVELS } from "./src/game/levels";
import { createHub } from "./src/server/hub";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const app = next({ dev });

// Run migrations on startup
async function runMigrations() {
  try {
    console.log("Running database migrations...");
    await migrate(db, { migrationsFolder: "./drizzle" });
    console.log("✓ Migrations complete");
  } catch (error) {
    console.error("Migration error:", error);
    console.error("Continuing startup anyway (migrations may have already run)");
  }
}

app.prepare().then(async () => {
  await runMigrations();
  const handle = app.getRequestHandler();
  const upgradeNext = app.getUpgradeHandler();
  const hub = createHub({
    random: Math.random,
    levels: LEVELS,
    onCleared: async (slug, players, timeMs) => {
      await insertTimeBySlug(slug, players, timeMs);
      return bestTimeBySlug(slug, players);
    },
  });

  const server = createServer((req, res) => handle(req, res));
  // /ws é das salas; o resto (HMR em dev) continua com o Next
  server.on("upgrade", (req, socket, head) => {
    if (req.url?.startsWith("/ws")) hub.handleUpgrade(req, socket, head);
    else upgradeNext(req, socket, head);
  });
  server.listen(port, () => console.log(`> Sunset Park em http://localhost:${port} (${dev ? "dev" : "produção"})`));
});
