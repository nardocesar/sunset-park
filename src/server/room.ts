import { MAX_PLAYERS } from "@/game/engine/constants";
import { parseLevel, type LevelDef } from "@/game/engine/level";
import { nextFreeCowboy } from "@/game/cowboys";
import { STEP_MS } from "@/net/clock";
import type { ClientMsg, ErrorCode, RoomView, ServerMsg } from "@/net/protocol";
import { createMatch, type Match } from "./match";
import { trackServerEvent } from "@/lib/analyticsServer";

/** Quanto tempo um desconectado mantém o lugar em partida (F5, queda de Wi-Fi). */
export const GRACE_MS = 30_000;
/** No lobby, o anfitrião/membro some mais rápido para a sala não ficar congelada. */
export const LOBBY_GRACE_MS = 5_000;
/** Sala sem ninguém conectado por este tempo é removida. */
export const EMPTY_MS = 60_000;
/** Depois de concluir a fase, todos voltam ao lobby. */
export const CLEARED_MS = 5_000;

export type Send = (msg: ServerMsg) => void;
export type RoomDeps = {
  random: () => number;
  newId: () => string;
  levels: (LevelDef & { slug: string })[];
  /** Recorde da fase para esse número de jogadores (mostrado durante a partida). */
  bestTime: (slug: string, players: number) => Promise<number | null>;
  /** Grava o tempo e devolve o recorde para esse número de jogadores. */
  onCleared: (slug: string, players: number, timeMs: number) => Promise<number | null>;
};
export type JoinResult = { ok: true; id: string } | { ok: false; code: ErrorCode };
export type Room = ReturnType<typeof createRoom>;

type Member = { 
  id: string; 
  token: string; 
  nick: string; 
  cowboy: number; 
  send: Send | null; 
  offSince: number;
  /** Saiu de vez no meio da partida: assento fica inerte (input 0) para a fase terminar. */
  abandoned?: boolean;
  badge?: boolean;
  cosmetics?: { hat?: string; color?: string; trail?: boolean };
};

const noopSend: Send = () => {};

/** Regras de uma sala. Sem sockets nem relógio: quem chama passa `send` e `now`. */
export function createRoom(code: string, deps: RoomDeps, now: number, customName?: string) {
  let members: Member[] = [];
  let state: RoomView["state"] = "lobby";
  let slug: string | null = null;
  let emptySince: number | null = now;
  let match: Match | null = null;
  /** Ids na ordem dos jogadores da partida (assento = índice). */
  let seats: string[] = [];
  let clearedAt: number | null = null;
  /** Recorde da partida atual, para quem reconectar no meio dela. */
  let best: number | null = null;
  const roomCustomName: string | undefined = customName;

  const find = (id: string) => members.find((m) => m.id === id);
  /** Membros visíveis no lobby: abandonados no meio da fase somem da lista. */
  const visibleMembers = () => members.filter((m) => !m.abandoned);
  const promoteHost = () => {
    const live = visibleMembers().filter((m) => m.send && m.send !== noopSend);
    const rest = members.filter((m) => !live.includes(m));
    if (live.length && members[0] !== live[0]) members = [...live, ...rest];
  };
  const view = (): RoomView => ({
    code,
    state,
    slug,
    customName: roomCustomName,
    members: visibleMembers().map((m, i) => ({
      id: m.id,
      nick: m.nick,
      cowboy: m.cowboy,
      host: i === 0,
      online: m.send !== null && m.send !== noopSend,
      playing: seats.includes(m.id),
      badge: m.badge,
      cosmetics: m.cosmetics,
    })),
  });
  const broadcast = (msg: ServerMsg) => {
    for (const m of members) {
      if (m.send && m.send !== noopSend) m.send(msg);
    }
  };
  /** Mensagens da partida só para quem está jogando (e ainda conectado). */
  const toSeats = (msg: ServerMsg) => {
    for (const id of seats) {
      const m = find(id);
      if (m?.send && m.send !== noopSend) m.send(msg);
    }
  };
  const sendRoom = () => broadcast({ t: "room", room: view() });
  const noticeLeft = (nick: string) => broadcast({ t: "notice", kind: "left", nick });
  const startMsg = (): ServerMsg => ({ t: "start", slug: slug!, seats: seats.map((id) => ({ id, cowboy: find(id)!.cowboy })) });
  const offlineSeats = () =>
    seats.filter((id) => {
      const m = find(id);
      return !m || (!m.abandoned && !m.send);
    });
  const pausedMsg = (now: number): ServerMsg => {
    const ids = offlineSeats();
    const since = Math.min(...ids.map((id) => find(id)!.offSince));
    return { t: "paused", ids, ms: Math.max(0, since + GRACE_MS - now) };
  };
  const toLobby = () => {
    state = "lobby";
    match = null;
    seats = [];
    clearedAt = null;
    // Drop abandoned seats once the level is over
    members = members.filter((m) => !m.abandoned);
    promoteHost();
  };

  function join(nick: string, token: string | null, send: Send, now: number, entitlements?: { badge: boolean; cosmetics: { hat?: string; color?: string; trail?: boolean } }): JoinResult {
    let m = token ? members.find((x) => x.token === token) : undefined;
    if (m) {
      m.send = send;
      m.offSince = 0;
      // Update entitlements on rejoin
      if (entitlements) {
        m.badge = entitlements.badge;
        m.cosmetics = entitlements.cosmetics;
      }
    } else {
      if (members.length >= MAX_PLAYERS) return { ok: false, code: "full" };
      const cowboy = nextFreeCowboy(members.map((x) => x.cowboy), -1, 1)!;
      m = { 
        id: deps.newId(), 
        token: deps.newId(), 
        nick, 
        cowboy, 
        send, 
        offSince: 0,
        badge: entitlements?.badge,
        cosmetics: entitlements?.cosmetics,
      };
      members.push(m);
    }
    emptySince = null;
    send({ t: "welcome", you: m.id, token: m.token });
    sendRoom();
    if (match && seats.includes(m.id)) {
      send(startMsg());
      send(match.snapshot());
      send({ t: "best", bestMs: best });
      if (state === "paused") {
        if (offlineSeats().length === 0) {
          state = "playing";
          toSeats(match.resume(now));
          sendRoom();
        } else send(pausedMsg(now));
      }
    }
    return { ok: true, id: m.id };
  }

  function disconnect(id: string, send: Send, now: number) {
    const m = find(id);
    if (!m || m.send !== send) return; // socket antigo de quem já reconectou
    m.send = null;
    m.offSince = now;
    if (match && seats.includes(id) && clearedAt === null && !m.abandoned) {
      if (state === "playing") {
        state = "paused";
        match.pause();
      }
      toSeats(pausedMsg(now));
    }
    if (!members.some((x) => x.send && x.send !== noopSend)) emptySince = now;
    sendRoom();
  }

  function handle(id: string, msg: ClientMsg, now: number): ErrorCode | "drop" | null {
    const m = find(id);
    if (!m || m.abandoned) return "drop";
    const isHost = visibleMembers()[0] === m;
    switch (msg.t) {
      case "cowboy": {
        if (state !== "lobby") return "bad_state";
        const c = nextFreeCowboy(members.map((x) => x.cowboy), m.cowboy, msg.dir);
        if (c !== null) {
          m.cowboy = c;
          sendRoom();
        }
        return null;
      }
      case "pick": {
        if (!isHost) return "not_host";
        if (state !== "lobby") return "bad_state";
        const picked = msg.slug === "random" ? deps.levels[Math.floor(deps.random() * deps.levels.length)].slug : msg.slug;
        if (!deps.levels.some((l) => l.slug === picked)) return "bad_state";
        slug = picked;
        sendRoom();
        return null;
      }
      case "start": {
        if (!isHost) return "not_host";
        const online = visibleMembers().filter((x) => x.send && x.send !== noopSend);
        if (state !== "lobby" || !slug || online.length < 2) return "bad_state";
        const def = deps.levels.find((l) => l.slug === slug)!;
        seats = online.map((x) => x.id);
        match = createMatch(parseLevel(def), seats.length, now);
        state = "playing";
        toSeats(startMsg());
        sendRoom();
        const started = match;
        best = null;
        deps
          .bestTime(slug, seats.length)
          .catch(() => null)
          .then((bestMs) => {
            if (match !== started) return;
            best = bestMs;
            toSeats({ t: "best", bestMs });
          });
        
        // Track room_started and level_started events
        trackServerEvent("room_started", { code });
        trackServerEvent("level_started", { slug, playerCount: seats.length });
        
        return null;
      }
      case "toLobby":
        if (!isHost) return "not_host";
        if (state === "lobby") return "bad_state";
        toLobby();
        sendRoom();
        return null;
      case "restart":
        if (state === "playing" && match && seats.includes(id)) match.restart();
        return null;
      case "input": {
        const seat = seats.indexOf(id);
        if (!match || seat < 0) return null; // input atrasado de partida que já acabou
        return match.input(seat, msg.f, msg.bits, now) ? null : "drop";
      }
      case "resync":
        if (match && seats.includes(id)) m.send?.(match.snapshot());
        return null;
      case "ping":
        m.send?.({ t: "pong", at: msg.at, frame: match ? match.virtualFrame(now) : 0 });
        return null;
      case "join":
        return "bad_state";
    }
  }

  function tick(now: number) {
    const grace = state === "lobby" ? LOBBY_GRACE_MS : GRACE_MS;
    const expired = members.filter((m) => !m.abandoned && !m.send && m.offSince > 0 && now - m.offSince >= grace);
    if (expired.length) {
      for (const m of expired) {
        noticeLeft(m.nick);
        if (match && seats.includes(m.id) && clearedAt === null) {
          // Mid-level: keep the seat inert so remaining players can finish
          m.abandoned = true;
          m.send = noopSend;
          m.offSince = 0;
        } else {
          members = members.filter((x) => x !== m);
        }
      }
      promoteHost();
      if (!members.some((x) => x.send && x.send !== noopSend)) emptySince = now;
      if (match && state === "paused" && offlineSeats().length === 0) {
        state = "playing";
        toSeats(match.resume(now));
      }
      sendRoom();
    }
    if (!match || state !== "playing") return;
    for (const msg of match.tick(now)) toSeats(msg);
    if (clearedAt === null && match.world().status === "cleared") {
      clearedAt = now;
      const timeMs = Math.round(match.world().frame * STEP_MS);
      
      // Track level_cleared event
      trackServerEvent("level_cleared", { code, slug: slug!, playerCount: seats.length, timeMs });
      
      deps
        .onCleared(slug!, seats.length, timeMs)
        .catch(() => null)
        .then((bestMs) => toSeats({ t: "cleared", timeMs, bestMs }));
    }
    if (clearedAt !== null && now - clearedAt >= CLEARED_MS) {
      toLobby();
      sendRoom();
    }
  }

  const isDead = (now: number) => emptySince !== null && now - emptySince >= EMPTY_MS;

  return { code, join, disconnect, handle, tick, isDead, view };
}
