import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";

/** Conta eventos por chave (IP) numa janela fixa; `hit` diz se ainda cabe. */
export function createLimiter(windowMs: number, max: number) {
  const buckets = new Map<string, { start: number; count: number }>();
  let lastSweep = 0;
  return {
    hit(key: string, now: number): boolean {
      if (now - lastSweep >= windowMs) {
        lastSweep = now;
        for (const [k, b] of buckets) if (now - b.start >= windowMs) buckets.delete(k);
      }
      let b = buckets.get(key);
      if (!b || now - b.start >= windowMs) {
        b = { start: now, count: 0 };
        buckets.set(key, b);
      }
      return ++b.count <= max;
    },
    size: () => buckets.size,
  };
}

/**
 * Navegadores sempre mandam Origin no WebSocket: outro site abrindo conexões aqui é recusado.
 * Sem Origin é cliente fora do navegador, que forjaria o cabeçalho de qualquer jeito.
 */
export function originAllowed(origin: string | undefined, host: string | undefined, extra: string[]): boolean {
  if (origin === undefined) return true;
  if (extra.includes(origin)) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Chave de limite de um IP. IPv6 vira o prefixo /64 (uma casa recebe um /64 inteiro e
 * trocaria de endereço a cada conexão); IPv4, inclusive mapeado em IPv6, fica como está.
 * Endereço inválido vira "invalid": uma conta só, nunca uma exceção.
 */
export function ipKey(ip: string): string {
  if (!isIP(ip)) return "invalid";
  const v4 = /^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (v4) return v4[1];
  const [head, tail] = ip.split("%")[0].toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  const full = [...left, ...Array<string>(zeros).fill("0"), ...right];
  return full.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

/** Tira o que alguns proxies acrescentam: colchetes do IPv6 e porta. */
function bareIp(entry: string): string {
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(entry);
  if (bracketed) return bracketed[1];
  const v4port = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(entry);
  return v4port ? v4port[1] : entry;
}

/**
 * Atrás de proxy (Railway) o socket é do proxy; o IP real é a última entrada do
 * X-Forwarded-For, a que o próprio proxy acrescentou. As anteriores vêm do cliente.
 * Entrada que não é IP válido é ignorada (vale o `fallback`, o endereço do socket).
 */
export function forwardedIp(xff: string | string[] | null | undefined, fallback: string, trustProxy: boolean): string {
  const raw = Array.isArray(xff) ? xff.join(",") : xff;
  const last = trustProxy && raw ? bareIp(raw.split(",").at(-1)!.trim()) : "";
  return ipKey(isIP(last) ? last : fallback);
}

export function clientIp(req: IncomingMessage, trustProxy: boolean): string {
  return forwardedIp(req.headers["x-forwarded-for"], req.socket.remoteAddress || "unknown", trustProxy);
}

/** Atrás do proxy do Railway em produção; em dev não há proxy e o cabeçalho seria do cliente. */
export function trustProxyFromEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.TRUST_PROXY ?? (env.NODE_ENV === "production" ? "1" : "0")) === "1";
}

/** `WS_LIMITS=0` desliga os limites por IP (WebSocket e HTTP) se o proxy esconder o IP real. */
export function perIpLimitsOff(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.WS_LIMITS === "0";
}
