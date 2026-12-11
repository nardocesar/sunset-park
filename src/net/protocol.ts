import type { Change } from "./timeline";

/** `busy`: servidor no teto de salas ou limite de tentativas do IP; tente de novo em um minuto. */
export type ErrorCode = "not_found" | "full" | "not_host" | "bad_state" | "busy";

export type MemberView = { 
  id: string; 
  nick: string; 
  cowboy: number; 
  host: boolean; 
  online: boolean; 
  playing: boolean;
  badge?: boolean;
  cosmetics?: { hat?: string; color?: string; trail?: boolean };
};
export type RoomView = { 
  code: string; 
  state: "lobby" | "playing" | "paused"; 
  slug: string | null; 
  members: MemberView[];
  customName?: string;
};

export type ClientMsg =
  | { t: "join"; code: string | null; nick: string; token: string | null; entitlement?: string; customName?: string }
  | { t: "cowboy"; dir: 1 | -1 }
  | { t: "pick"; slug: string }
  | { t: "start" }
  | { t: "toLobby" }
  | { t: "restart" }
  | { t: "resync" }
  | { t: "input"; f: number; bits: number }
  | { t: "ping"; at: number };

export type ServerMsg =
  | { t: "welcome"; you: string; token: string }
  | { t: "room"; room: RoomView }
  | { t: "error"; code: ErrorCode }
  | { t: "start"; slug: string; seats: { id: string; cowboy: number }[] }
  | { t: "tick"; s: number; changes: Change[]; resets: number[] }
  | { t: "hash"; s: number; h: number }
  | { t: "snapshot"; s: number; world: string; bits: number[] }
  | { t: "paused"; ids: string[]; ms: number }
  | { t: "resume"; s: number; inMs: number }
  | { t: "best"; bestMs: number | null }
  | { t: "cleared"; timeMs: number; bestMs: number | null }
  | { t: "notice"; kind: "left"; nick: string }
  | { t: "pong"; at: number; frame: number };

export const MAX_NICK = 16;
/** Nome de sala privada (Sunset Pass). */
export const MAX_ROOM_NAME = 32;
/** Cabe o join mais gordo: token de entitlement com todos os cosméticos e nome de sala. */
export const MAX_MSG = 1024;
const MAX_ENTITLEMENT = 768;
/** 4 letras sem I nem O (não se confundem com 1 e 0). */
export const CODE_RE = /^[A-HJ-NP-Z]{4}$/;
const SLUG_RE = /^(\d{1,2}-\d{1,2}|random)$/;

/** Algo que aparece na tela: letra, número, símbolo (emoji) ou pontuação. */
const VISIBLE = /[\p{L}\p{N}\p{S}\p{P}]/u;
/**
 * Varre o apelido mantendo só os invisíveis que compõem emoji: a bandeira 🏴 com suas tags
 * (grupo 1) e o ZWJ entre dois emojis (grupo 2). Fora disso, controle e formatação (inversão
 * de direção, largura zero, tags soltas…) e as letras "vazias" que se desenham em branco saem.
 */
const HIDDEN =
  /(\u{1F3F4}[\u{E0020}-\u{E007E}]+\u{E007F})|(\p{Extended_Pictographic}\uFE0F?\u200D)(?=\p{Extended_Pictographic})|[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}\p{Cn}\u115F\u1160\u3164\uFFA0\u2800]/gu;

/**
 * Apelido sem caracteres invisíveis nem espaços nas pontas, com pelo menos um visível;
 * null se ficar vazio ou longo demais. Evita apelido em branco ou que inverte o texto ao lado.
 */
function cleanText(raw: string, max: number): string | null {
  const s = raw.normalize("NFC").replace(HIDDEN, (_, flag?: string, zwj?: string) => flag ?? zwj ?? "").replace(/\s+/g, " ").trim();
  return s.length >= 1 && s.length <= max && VISIBLE.test(s) ? s : null;
}

export function cleanNick(raw: string): string | null {
  return cleanText(raw, MAX_NICK);
}

/** Nome de sala com a mesma limpeza do apelido; inválido vira null (a sala sai sem nome). */
export function cleanRoomName(raw: string): string | null {
  return cleanText(raw, MAX_ROOM_NAME);
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** Valida o que vem do cliente: qualquer coisa fora do formato vira null (o hub derruba o socket). */
export function parseClientMsg(raw: string): ClientMsg | null {
  if (raw.length > MAX_MSG) return null;
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof m !== "object" || m === null) return null;
  const o = m as Record<string, unknown>;
  switch (o.t) {
    case "join": {
      const code = o.code === null ? null : typeof o.code === "string" && CODE_RE.test(o.code) ? o.code : undefined;
      const token = o.token === null ? null : typeof o.token === "string" && o.token.length <= 64 ? o.token : undefined;
      const entitlement = typeof o.entitlement === "string" && o.entitlement.length <= MAX_ENTITLEMENT ? o.entitlement : undefined;
      const customName = (typeof o.customName === "string" && cleanRoomName(o.customName)) || undefined;
      const nick = typeof o.nick === "string" ? cleanNick(o.nick) : null;
      if (code === undefined || token === undefined || nick === null) return null;
      return { t: "join", code, nick, token, entitlement, ...(customName && { customName }) };
    }
    case "cowboy":
      return o.dir === 1 || o.dir === -1 ? { t: "cowboy", dir: o.dir } : null;
    case "pick":
      return typeof o.slug === "string" && SLUG_RE.test(o.slug) ? { t: "pick", slug: o.slug } : null;
    case "start":
      return { t: "start" };
    case "toLobby":
      return { t: "toLobby" };
    case "restart":
      return { t: "restart" };
    case "resync":
      return { t: "resync" };
    case "input":
      return isInt(o.f, 0, 10_000_000) && isInt(o.bits, 0, 15) ? { t: "input", f: o.f, bits: o.bits } : null;
    case "ping":
      return typeof o.at === "number" && Number.isFinite(o.at) ? { t: "ping", at: o.at } : null;
    default:
      return null;
  }
}
