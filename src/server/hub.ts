import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";
import { MAX_MSG, parseClientMsg, type ServerMsg } from "@/net/protocol";
import { clientIp, createLimiter, originAllowed } from "./limits";
import { log as defaultLog, type Log } from "./log";
import { trackServerEvent } from "@/lib/analyticsServer";
import { verifyEntitlementToken } from "@/lib/auth";
import { createRoom, type Room, type RoomDeps } from "./room";

const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
/** Intervalo do laço das salas: curto para os quadros de 16,7 ms saírem no tempo. */
const TICK_MS = 4;
const MAX_MSGS_PER_SEC = 120;
const MINUTE = 60_000;

/** Tetos contra abuso. Os padrões cabem num jogo de amigos; os testes passam valores pequenos. */
export type HubLimits = {
  /** Salas abertas ao mesmo tempo no processo. */
  maxRooms: number;
  /** Conexões simultâneas de um IP (uma LAN party atrás do mesmo NAT cabe). */
  maxConnsPerIp: number;
  /** Salas que um IP pode criar por minuto. */
  roomsPerIpPerMin: number;
  /**
   * Salas abertas ao mesmo tempo criadas pelo mesmo IP: poucos IPs não lotam o teto global.
   * Conta enquanto a sala existir (inclusive o minuto vazia antes de sumir), mesmo que o
   * criador já tenha saído. Um NAT grande (escola, escritório) pode bater nisso.
   */
  roomsPerIp: number;
  /** Códigos errados por IP por minuto: torna inviável varrer os códigos atrás de salas. */
  failedJoinsPerIpPerMin: number;
  /** Quem conecta e não manda `join` nesse tempo é derrubado. */
  joinTimeoutMs: number;
  /** Ping do servidor; quem não responde até o próximo é derrubado. */
  heartbeatMs: number;
  /** Lê o IP real do X-Forwarded-For (só atrás de proxy que o acrescenta). */
  trustProxy: boolean;
  /** Origens aceitas além da própria página (ex.: outro domínio do mesmo jogo). */
  allowedOrigins: string[];
};

export const DEFAULT_LIMITS: HubLimits = {
  maxRooms: 1000,
  maxConnsPerIp: 24,
  roomsPerIpPerMin: 10,
  roomsPerIp: 5,
  failedJoinsPerIpPerMin: 10,
  joinTimeoutMs: 10_000,
  heartbeatMs: 20_000,
  trustProxy: false,
  allowedOrigins: [],
};

export type Hub = ReturnType<typeof createHub>;

/** Liga sockets a salas. Cada socket começa com `join`; depois tudo vai para a sala dele. */
export function createHub(deps: Omit<RoomDeps, "newId">, limits: Partial<HubLimits> = {}, baseLog: Log = defaultLog) {
  const L = { ...DEFAULT_LIMITS, ...limits };
  // recusas e limites: no máximo 5 linhas por minuto por (evento, IP), para o ataque não inundar o log
  const noisy = createLimiter(MINUTE, 5);
  const log: Log = (event, fields) => {
    if ((event === "rejected" || event === "rate_limited") && !noisy.hit(`${event}:${fields?.ip}`, Date.now())) return;
    baseLog(event, fields);
  };
  const rooms = new Map<string, Room>();
  /** Sockets de cada sala: se a sala quebrar, todos são avisados (fechados). */
  const sockets = new Map<Room, Set<WebSocket>>();
  const connsByIp = new Map<string, number>();
  /** Quem criou cada sala e quantas salas abertas cada IP tem. */
  const creatorOf = new Map<Room, string>();
  const roomsByIp = new Map<string, number>();
  const bump = (m: Map<string, number>, k: string, d: number) => {
    const v = (m.get(k) ?? 0) + d;
    if (v > 0) m.set(k, v);
    else m.delete(k);
  };
  const roomCreates = createLimiter(MINUTE, L.roomsPerIpPerMin);
  const failedJoins = createLimiter(MINUTE, L.failedJoinsPerIpPerMin);
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MSG * 2 });
  wss.on("error", (err) => log("ws_server_error", { err: String(err) }));

  const newCode = () => {
    let code: string;
    do code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("");
    while (rooms.has(code));
    return code;
  };

  /** A sala ainda está no ar? (o código pode ter sido reaproveitado por outra) */
  const live = (room: Room) => rooms.get(room.code) === room;

  const removeRoom = (room: Room) => {
    if (!live(room)) return;
    rooms.delete(room.code);
    sockets.delete(room);
    const ip = creatorOf.get(room);
    if (ip !== undefined) bump(roomsByIp, ip, -1);
    creatorOf.delete(room);
  };

  /** Sala que lançou exceção sai do ar sozinha; o resto do servidor segue. */
  const killRoom = (room: Room, err: unknown) => {
    if (!live(room)) return;
    log("room_crashed", { room: room.code, err: String(err), stack: err instanceof Error ? err.stack : undefined });
    const members = sockets.get(room) ?? [];
    removeRoom(room);
    // terminate, não close: sem esperar o cliente, nada mais chega a esta sala
    for (const ws of members) ws.terminate();
  };

  const reject = (socket: Duplex, status: number, text: string) => {
    socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  };

  wss.on("connection", (ws: WebSocket, ip: string) => {
    let bound: { room: Room; id: string } | null = null;
    let budget = MAX_MSGS_PER_SEC;
    let windowStart = Date.now();
    let alive = true;
    bump(connsByIp, ip, 1);
    const send = (msg: ServerMsg) => {
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
    };
    const joinTimer = setTimeout(() => {
      if (!bound) ws.close(1008, "timeout");
    }, L.joinTimeoutMs);

    // sem este handler, um frame acima do maxPayload derruba o processo inteiro
    ws.on("error", (err) => log("ws_error", { ip, err: String(err) }));
    ws.on("pong", () => (alive = true));
    const heartbeat = setInterval(() => {
      if (!alive) return ws.terminate();
      alive = false;
      ws.ping();
    }, L.heartbeatMs);

    const onJoin = (msg: Extract<ReturnType<typeof parseClientMsg>, { t: "join" }>, now: number) => {
      let room = msg.code ? rooms.get(msg.code) : undefined;
      const isNewRoom = !room;
      if (msg.code && !room) {
        if (!failedJoins.hit(ip, now)) {
          log("rate_limited", { ip, what: "failed_join" });
          send({ t: "error", code: "busy" });
        } else send({ t: "error", code: "not_found" });
        return ws.close(1000);
      }
      if (!room) {
        const why =
          rooms.size >= L.maxRooms
            ? "max_rooms"
            : (roomsByIp.get(ip) ?? 0) >= L.roomsPerIp
              ? "rooms_per_ip"
              : !roomCreates.hit(ip, now)
                ? "room_create"
                : null;
        if (why) {
          log("rate_limited", { ip, what: why });
          send({ t: "error", code: "busy" });
          return ws.close(1000);
        }
      }
      // Sunset Pass: o token assinado diz o selo e os cosméticos do jogador
      const verified = msg.entitlement ? verifyEntitlementToken(msg.entitlement) : null;
      const entitlements = verified
        ? {
            badge: verified.badge,
            cosmetics: {
              hat: verified.cosmetics.find((c) => c.startsWith("hat_")),
              color: verified.cosmetics.find((c) => c.startsWith("color_")),
              trail: verified.cosmetics.includes("trail_dust"),
            },
          }
        : undefined;
      if (!room) {
        // nome de sala só com o Pass pago (sem ele, ignorado em silêncio); o parser já limpou o texto
        const customName = verified?.pass ? msg.customName : undefined;
        room = createRoom(newCode(), { ...deps, newId: randomUUID }, now, customName);
        rooms.set(room.code, room);
        sockets.set(room, new Set());
        creatorOf.set(room, ip);
        bump(roomsByIp, ip, 1);
        log("room_created", { room: room.code, ip, rooms: rooms.size });
        trackServerEvent("room_created", { code: room.code, hasCustomName: !!customName });
      }
      const res = room.join(msg.nick, msg.token, send, now, entitlements);
      // reconexão (F5, queda de rede) volta com token: não conta como entrada nova
      if (res.ok && !isNewRoom && !msg.token) trackServerEvent("room_joined", { code: room.code });
      if (!res.ok) {
        send({ t: "error", code: res.code });
        return ws.close(1000);
      }
      bound = { room, id: res.id };
      sockets.get(room)?.add(ws);
      clearTimeout(joinTimer);
    };

    ws.on("message", (data) => {
      const now = Date.now();
      if (now - windowStart >= 1000) {
        windowStart = now;
        budget = MAX_MSGS_PER_SEC;
      }
      if (--budget < 0) return ws.close(1008, "rate");
      const msg = parseClientMsg(String(data));
      if (!msg) return ws.close(1008, "invalid");

      if (!bound) {
        if (msg.t !== "join") return ws.close(1008, "invalid");
        try {
          return onJoin(msg, now);
        } catch (err) {
          log("join_failed", { ip, err: String(err) });
          return ws.close(1011, "error");
        }
      }

      if (!live(bound.room)) return ws.terminate(); // sala removida: nada mais vai para ela
      try {
        const err = bound.room.handle(bound.id, msg, now);
        if (err === "drop") return ws.close(1008, "invalid");
        if (err) send({ t: "error", code: err });
      } catch (err) {
        killRoom(bound.room, err);
      }
    });

    ws.on("close", () => {
      clearTimeout(joinTimer);
      clearInterval(heartbeat);
      bump(connsByIp, ip, -1);
      if (!bound || !live(bound.room)) return; // sala já removida
      sockets.get(bound.room)?.delete(ws);
      try {
        bound.room.disconnect(bound.id, send, Date.now());
      } catch (err) {
        killRoom(bound.room, err);
      }
    });
  });

  const loop = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      try {
        room.tick(now);
        if (room.isDead(now)) removeRoom(room);
      } catch (err) {
        killRoom(room, err);
      }
    }
  }, TICK_MS);

  return {
    rooms,
    handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
      socket.on("error", () => socket.destroy());
      // nada do que o cliente manda no upgrade pode virar exceção solta (derrubaria o processo)
      try {
        const ip = clientIp(req, L.trustProxy);
        if (!originAllowed(req.headers.origin, req.headers.host, L.allowedOrigins)) {
          log("rejected", { ip, why: "origin", origin: req.headers.origin });
          return reject(socket, 403, "Forbidden");
        }
        if ((connsByIp.get(ip) ?? 0) >= L.maxConnsPerIp) {
          log("rejected", { ip, why: "conns_per_ip" });
          return reject(socket, 429, "Too Many Requests");
        }
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, ip));
      } catch (err) {
        log("upgrade_failed", { err: String(err) });
        socket.destroy();
      }
    },
    stats: () => ({ rooms: rooms.size, sockets: wss.clients.size, ips: connsByIp.size }),
    close() {
      clearInterval(loop);
      for (const c of wss.clients) c.terminate();
      wss.close();
    },
  };
}
