import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseLevel } from "@/game/engine/level";
import { LEVELS } from "@/game/levels";
import { RIGHT } from "@/net/bits";
import type { ServerMsg } from "@/net/protocol";
import { createTimeline } from "@/net/timeline";
import { createEntitlementToken, createSessionToken } from "@/lib/auth";
import { createHub, type Hub, type HubLimits } from "./hub";
import { COUNTDOWN_MS } from "./match";
import { testClient } from "./testing/client";
import { TINY } from "./testing/tiny";

let server: Server;
let hub: Hub;
let url: string;
let cleared: [string, number, number][] = [];
let logged: string[] = [];

async function startHub(limits: Partial<HubLimits> = {}) {
  hub?.close();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(null)));
  logged = [];
  hub = createHub({
    random: () => 0,
    levels: [...LEVELS, TINY],
    bestTime: async () => 777,
      onCleared: async (slug, players, ms) => {
      cleared.push([slug, players, ms]);
      return 999;
    },
  }, limits, (event) => void logged.push(event));
  server = createServer();
  server.on("upgrade", (req, socket, head) => hub.handleUpgrade(req, socket, head));
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `ws://localhost:${(server.address() as AddressInfo).port}/ws`;
}

beforeEach(async () => {
  cleared = [];
  await startHub();
});

afterEach(async () => {
  hub.close();
  await new Promise((resolve) => server.close(resolve));
  server = undefined as unknown as Server;
  hub = undefined as unknown as Hub;
});

const create = async () => {
  const c = await testClient(url);
  c.send({ t: "join", code: null, nick: "Ana", token: null });
  return c;
};

describe("hub — proteção", () => {
  it("frame acima do limite derruba só aquele socket, não o processo", async () => {
    const bad = await testClient(url);
    bad.ws.on("error", () => {});
    bad.ws.send("x".repeat(5000));
    expect(await bad.closed).toBe(1009);
    const ok = await create();
    expect((await ok.next("room")).room.code).toMatch(/^[A-Z]{4}$/);
    expect(logged).toContain("ws_error");
  });

  it("sala que lança exceção sai do ar sozinha e as outras seguem", async () => {
    const a = await create();
    const { room } = await a.next("room");
    hub.rooms.get(room.code)!.handle = () => {
      throw new Error("bug");
    };
    a.send({ t: "ping", at: 1 });
    expect(await a.closed).toBe(1006); // terminate
    expect(hub.rooms.has(room.code)).toBe(false);
    expect(logged).toContain("room_crashed");
    await (await create()).next("room");
  });

  it("exceção no tick derruba só aquela sala", async () => {
    const a = await create();
    const { room: ra } = await a.next("room");
    const b = await create();
    const { room: rb } = await b.next("room");
    hub.rooms.get(ra.code)!.tick = () => {
      throw new Error("bug");
    };
    expect(await a.closed).toBe(1006); // terminate
    expect(hub.rooms.has(ra.code)).toBe(false);
    expect(hub.rooms.has(rb.code)).toBe(true);
    b.send({ t: "ping", at: 1 });
    await b.next("pong");
  });

  it("sala morta não recebe mais mensagens nem é derrubada duas vezes", async () => {
    const a = await create();
    const { room } = await a.next("room");
    let calls = 0;
    hub.rooms.get(room.code)!.handle = () => {
      calls++;
      throw new Error("bug");
    };
    // as duas chegam juntas: a segunda já encontra a sala fora do ar
    a.send({ t: "ping", at: 1 });
    a.send({ t: "ping", at: 2 });
    await a.closed;
    expect(calls).toBe(1);
    expect(logged.filter((e) => e === "room_crashed")).toHaveLength(1);
  });

  it("token de sessão enviado como entitlement não vale como Pass", async () => {
    // mesmo segredo, outro `aud`: entra como jogador comum, sem nome de sala nem selo
    const c = await testClient(url);
    c.send({ t: "join", code: null, nick: "Ana", token: null, entitlement: createSessionToken("p1", "a@b.c"), customName: "Sala VIP" });
    const m = await c.next("room");
    expect(m.room.customName).toBeUndefined();
    expect(m.room.members[0].badge).toBeFalsy();
  });

  it("nome de sala só com o Pass pago", async () => {
    const free = await testClient(url);
    free.send({ t: "join", code: null, nick: "Ana", token: null, entitlement: createEntitlementToken("p1", [], false, false), customName: "Sala VIP" });
    expect((await free.next("room")).room.customName).toBeUndefined();

    const paid = await testClient(url);
    paid.send({ t: "join", code: null, nick: "Bia", token: null, entitlement: createEntitlementToken("p2", ["hat_sheriff"], true, true), customName: "  Sala\u202E VIP  " });
    const m = await paid.next("room");
    expect(m.room.customName).toBe("Sala VIP");
    expect(m.room.members[0].badge).toBe(true);
    expect(m.room.members[0].cosmetics?.hat).toBe("hat_sheriff");
  });

  it("recusa WebSocket aberto por outro site", async () => {
    await expect(testClient(url, { headers: { Origin: "https://evil.com" } })).rejects.toThrow(/403/);
    const host = new URL(url).host;
    const ok = await testClient(url, { headers: { Origin: `http://${host}` } });
    ok.ws.close();
  });

  it("X-Forwarded-For malformado não derruba o processo", async () => {
    await startHub({ trustProxy: true });
    const c = await testClient(url, { headers: { "X-Forwarded-For": "1:2:3:4:5:6:7:8::1" } });
    c.send({ t: "join", code: null, nick: "Ana", token: null });
    await c.next("room");
  });

  it("limita conexões simultâneas por IP", async () => {
    await startHub({ maxConnsPerIp: 2 });
    const a = await testClient(url);
    await testClient(url);
    await expect(testClient(url)).rejects.toThrow(/429/);
    a.ws.close();
    await a.closed;
    await new Promise((r) => setTimeout(r, 20));
    (await testClient(url)).ws.close();
  });

  it("limita salas criadas por IP e o total de salas", async () => {
    await startHub({ roomsPerIpPerMin: 1 });
    await (await create()).next("room");
    const second = await create();
    expect(await second.next("error")).toEqual({ t: "error", code: "busy" });

    await startHub({ maxRooms: 1 });
    await (await create()).next("room");
    expect(await (await create()).next("error")).toEqual({ t: "error", code: "busy" });
  });

  it("limita salas abertas ao mesmo tempo por IP", async () => {
    await startHub({ roomsPerIp: 1 });
    const a = await create();
    await a.next("room");
    expect(await (await create()).next("error")).toEqual({ t: "error", code: "busy" });
    a.ws.close();
    await a.closed;
    // a sala só some depois do prazo de sala vazia; o teto vale enquanto ela existir
    expect(hub.stats().rooms).toBe(1);
  });

  it("limita códigos errados por IP: varrer códigos não funciona", async () => {
    await startHub({ failedJoinsPerIpPerMin: 2 });
    const codes: string[] = [];
    for (const code of ["ZZZZ", "ZZZY", "ZZZX"]) {
      const c = await testClient(url);
      c.send({ t: "join", code, nick: "Ana", token: null });
      codes.push((await c.next("error")).code);
    }
    expect(codes).toEqual(["not_found", "not_found", "busy"]);
  });

  it("quem conecta e não manda join é derrubado", async () => {
    await startHub({ joinTimeoutMs: 50 });
    const c = await testClient(url);
    expect(await c.closed).toBe(1008);
  });

  it("quem responde ao ping continua conectado", async () => {
    await startHub({ heartbeatMs: 30 });
    const c = await create();
    await c.next("room");
    await new Promise((r) => setTimeout(r, 200));
    c.send({ t: "ping", at: 1 });
    await c.next("pong");
  });

  it("quem não responde ao ping é derrubado", async () => {
    await startHub({ heartbeatMs: 30 });
    const c = await testClient(url, { autoPong: false });
    c.send({ t: "join", code: null, nick: "Ana", token: null });
    expect(await c.closed).toBe(1006);
  });
});

describe("hub", () => {
  it("cria sala e outro jogador entra pelo código", async () => {
    const a = await testClient(url);
    a.send({ t: "join", code: null, nick: "Ana", token: null });
    const { room } = await a.next("room");
    expect(room.code).toMatch(/^[A-HJ-NP-Z]{4}$/);

    const b = await testClient(url);
    b.send({ t: "join", code: room.code, nick: "Bia", token: null });
    const { room: seen } = await b.next("room");
    expect(seen.members.map((m) => m.nick)).toEqual(["Ana", "Bia"]);
  });

  it("código inexistente recebe not_found e é desconectado", async () => {
    const c = await testClient(url);
    c.send({ t: "join", code: "ZZZZ", nick: "Ana", token: null });
    expect(await c.next("error")).toEqual({ t: "error", code: "not_found" });
    await c.closed;
  });

  it("mensagem inválida derruba o socket com 1008", async () => {
    const c = await testClient(url);
    c.ws.send("{lixo");
    expect(await c.closed).toBe(1008);
  });

  it("primeira mensagem precisa ser join", async () => {
    const c = await testClient(url);
    c.send({ t: "start" });
    expect(await c.closed).toBe(1008);
  });

  it("reconexão com token devolve o mesmo id", async () => {
    const a = await testClient(url);
    a.send({ t: "join", code: null, nick: "Ana", token: null });
    const { you, token } = await a.next("welcome");
    const { room } = await a.next("room");
    a.ws.close();
    await a.closed;
    const again = await testClient(url);
    again.send({ t: "join", code: room.code, nick: "Ana", token });
    expect((await again.next("welcome")).you).toBe(you);
  });

  it("rajada de mensagens acima do limite derruba o socket", async () => {
    const c = await testClient(url);
    c.send({ t: "join", code: null, nick: "Ana", token: null });
    for (let i = 0; i < 200; i++) c.send({ t: "ping", at: i });
    expect(await c.closed).toBe(1008);
  });
});

/** Reproduz o confirmado a partir do que o cliente recebeu e confere cada hash. */
function replay(inbox: ServerMsg[]) {
  const tl = createTimeline(parseLevel(TINY), 2, -1);
  let checked = 0;
  let mismatches = 0;
  for (const m of inbox) {
    if (m.t === "tick") tl.confirm(m.s, m.changes, m.resets);
    if (m.t === "hash" && tl.frame() === m.s) {
      checked++;
      if (tl.hash() !== m.h) mismatches++;
    }
  }
  return { checked, mismatches, status: tl.world().status };
}

it("partida com latências diferentes: hashes batem em todos e a fase conclui", async () => {
  const a = await testClient(url);
  a.send({ t: "join", code: null, nick: "Ana", token: null });
  const { room } = await a.next("room");
  const b = await testClient(url);
  b.send({ t: "join", code: room.code, nick: "Bia", token: null });
  await b.next("welcome");
  a.send({ t: "pick", slug: "99-1" });
  a.send({ t: "start" });
  await a.next("start");
  await b.next("start");
  // os dois seguram → desde o quadro 1; o de Bia chega depois da contagem, atrasado:
  // o servidor reagenda para o próximo quadro dele e todos precisam continuar iguais
  a.send({ t: "input", f: 1, bits: RIGHT }, 30);
  b.send({ t: "input", f: 1, bits: RIGHT }, COUNTDOWN_MS + 300);

  const doneA = await a.next("cleared", 15_000);
  const doneB = await b.next("cleared", 15_000);
  expect(doneA).toEqual(doneB);
  expect(doneA.bestMs).toBe(999);
  for (const c of [a, b]) {
    const r = replay(c.inbox);
    expect(r.checked).toBeGreaterThan(0);
    expect(r.mismatches).toBe(0);
    expect(r.status).toBe("cleared");
  }
  expect(cleared).toEqual([["99-1", 2, doneA.timeMs]]);
}, 20_000);
