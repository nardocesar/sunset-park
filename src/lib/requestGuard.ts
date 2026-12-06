import { createHash, timingSafeEqual } from "node:crypto";
import { createLimiter, forwardedIp, perIpLimitsOff, trustProxyFromEnv } from "@/server/limits";

/** IP do cliente numa rota HTTP, pela mesma regra do WebSocket (última entrada do X-Forwarded-For). */
export function requestIp(headers: Headers): string {
  return forwardedIp(headers.get("x-forwarded-for"), "unknown", trustProxyFromEnv());
}

/** Limite por chave numa janela fixa, em memória (o app roda num processo só). */
export function keyLimiter(windowMs: number, max: number) {
  const l = createLimiter(windowMs, max);
  return (key: string, now = Date.now()) => l.hit(key, now);
}

/** Limite por IP; `WS_LIMITS=0` desliga, como no WebSocket. */
export function ipLimiter(windowMs: number, max: number) {
  const l = createLimiter(windowMs, max);
  return (headers: Headers, now = Date.now()) => perIpLimitsOff() || l.hit(requestIp(headers), now);
}

/** Compara segredos sem vazar, pelo tempo de resposta, quantos caracteres batem. */
export function safeEqual(a: string | null | undefined, b: string): boolean {
  if (typeof a !== "string") return false;
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}
