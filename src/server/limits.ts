import type { IncomingMessage } from "node:http";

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
 */
export function ipKey(ip: string): string {
  const v4 = /^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (v4) return v4[1];
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.split("%")[0].toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = ip.includes("::") && tail ? tail.split(":") : [];
  const full = ip.includes("::") ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right] : left;
  return full.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

/**
 * Atrás de proxy (Railway) o socket é do proxy; o IP real é a última entrada do
 * X-Forwarded-For, a que o próprio proxy acrescentou. As anteriores vêm do cliente.
 */
export function clientIp(req: IncomingMessage, trustProxy: boolean): string {
  const xff = req.headers["x-forwarded-for"];
  const raw = Array.isArray(xff) ? xff.join(",") : xff;
  const last = trustProxy && raw ? raw.split(",").at(-1)!.trim() : "";
  return ipKey(last || req.socket.remoteAddress || "unknown");
}
