import { createServer } from "node:http";
import next from "next";
import { bestTimeBySlug, insertTimeBySlug } from "./src/db/queries";
import { LEVELS } from "./src/game/levels";
import { createHub } from "./src/server/hub";
import { log } from "./src/server/log";
import { perIpLimitsOff, trustProxyFromEnv } from "./src/server/limits";
import { authConfigured } from "./src/lib/auth";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
/** Em produção (Railway) há um proxy na frente que acrescenta o IP real ao X-Forwarded-For. */
const trustProxy = trustProxyFromEnv();
/** Válvula de emergência: WS_LIMITS=0 desliga os limites por IP (o teto global de salas fica). */
const perIpOff = perIpLimitsOff();
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean);
const app = next({ dev });

// exceção solta: registra e sai, para o Railway reiniciar num estado limpo
process.on("uncaughtException", (err) => {
  log("uncaught_exception", { err: String(err), stack: err.stack });
  process.exit(1);
});
process.on("unhandledRejection", (err) => log("unhandled_rejection", { err: String(err) }));

app.prepare().then(() => {
  const handle = app.getRequestHandler();
  const upgradeNext = app.getUpgradeHandler();
  const hub = createHub(
    {
      random: Math.random,
      levels: LEVELS,
      bestTime: bestTimeBySlug,
      onCleared: async (slug, players, timeMs) => {
        await insertTimeBySlug(slug, players, timeMs);
        return bestTimeBySlug(slug, players);
      },
    },
    {
      trustProxy,
      allowedOrigins,
      ...(perIpOff && {
        maxConnsPerIp: Infinity,
        roomsPerIp: Infinity,
        roomsPerIpPerMin: Infinity,
        failedJoinsPerIpPerMin: Infinity,
      }),
    },
  );

  const server = createServer((req, res) => handle(req, res));
  // /ws é das salas; o resto (HMR em dev) continua com o Next
  server.on("upgrade", (req, socket, head) => {
    if (req.url?.startsWith("/ws")) hub.handleUpgrade(req, socket, head);
    else if (dev) upgradeNext(req, socket, head);
    else socket.destroy();
  });
  setInterval(() => log("stats", hub.stats()), 60_000).unref();
  server.listen(port, () => {
    log("listening", { port, dev, trustProxy, perIpLimits: !perIpOff });
    // sem segredo próprio o login fica desligado (o jogo segue no ar): avisa alto no log
    if (!authConfigured()) log("auth_disabled", { why: "JWT_SECRET ausente, padrão ou com menos de 32 caracteres" });
  });
});
