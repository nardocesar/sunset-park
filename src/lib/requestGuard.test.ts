import { afterEach, describe, expect, it, vi } from "vitest";
import { ipLimiter, requestIp, safeEqual } from "./requestGuard";

const h = (xff?: string) => new Headers(xff ? { "x-forwarded-for": xff } : {});

afterEach(() => vi.unstubAllEnvs());

describe("requestIp", () => {
  it("atrás do proxy vale a última entrada do X-Forwarded-For", () => {
    vi.stubEnv("TRUST_PROXY", "1");
    expect(requestIp(h("6.6.6.6, 203.0.113.7"))).toBe("203.0.113.7");
    expect(requestIp(h("lixo"))).toBe("invalid");
  });

  it("sem proxy confiável o cabeçalho é ignorado", () => {
    vi.stubEnv("TRUST_PROXY", "0");
    expect(requestIp(h("203.0.113.7"))).toBe("invalid");
  });
});

describe("ipLimiter", () => {
  it("conta por IP e `WS_LIMITS=0` desliga", () => {
    vi.stubEnv("TRUST_PROXY", "1");
    const hit = ipLimiter(60_000, 2);
    expect([hit(h("1.1.1.1"), 0), hit(h("1.1.1.1"), 1), hit(h("1.1.1.1"), 2)]).toEqual([true, true, false]);
    expect(hit(h("2.2.2.2"), 3)).toBe(true);
    vi.stubEnv("WS_LIMITS", "0");
    expect(hit(h("1.1.1.1"), 4)).toBe(true);
  });
});

describe("safeEqual", () => {
  it("compara segredos de qualquer tamanho", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abd", "abc")).toBe(false);
    expect(safeEqual("ab", "abc")).toBe(false);
    expect(safeEqual(null, "abc")).toBe(false);
    expect(safeEqual(undefined, "")).toBe(false);
  });
});
