import { describe, expect, it } from "vitest";
import { clientIp, createLimiter, ipKey, originAllowed } from "./limits";

describe("limitador por chave", () => {
  it("deixa passar até o máximo dentro da janela e libera quando ela vira", () => {
    const l = createLimiter(1000, 2);
    expect(l.hit("a", 0)).toBe(true);
    expect(l.hit("a", 10)).toBe(true);
    expect(l.hit("a", 20)).toBe(false);
    expect(l.hit("b", 20)).toBe(true); // outra chave tem a própria conta
    expect(l.hit("a", 1000)).toBe(true);
  });

  it("esquece chaves antigas para não crescer sem fim", () => {
    const l = createLimiter(1000, 1);
    l.hit("a", 0);
    l.hit("b", 5000);
    expect(l.size()).toBe(1);
  });
});

describe("origem do WebSocket", () => {
  it("aceita a própria página, sem Origin (cliente fora do navegador) e a lista extra", () => {
    expect(originAllowed(undefined, "park.app", [])).toBe(true);
    expect(originAllowed("https://park.app", "park.app", [])).toBe(true);
    expect(originAllowed("http://localhost:3000", "localhost:3000", [])).toBe(true);
    expect(originAllowed("https://outro.app", "park.app", ["https://outro.app"])).toBe(true);
  });

  it("recusa outro site e Origin malformado", () => {
    expect(originAllowed("https://evil.com", "park.app", [])).toBe(false);
    expect(originAllowed("https://park.app.evil.com", "park.app", [])).toBe(false);
    expect(originAllowed("null", "park.app", [])).toBe(false);
  });
});

describe("IP do cliente", () => {
  const req = (xff: string | undefined, addr = "10.0.0.1") =>
    ({ headers: xff ? { "x-forwarded-for": xff } : {}, socket: { remoteAddress: addr } }) as never;

  it("sem proxy confiável usa o endereço do socket e ignora o cabeçalho", () => {
    expect(clientIp(req("1.2.3.4"), false)).toBe("10.0.0.1");
  });

  it("entrada malformada não derruba nada: cai no endereço do socket", () => {
    for (const bad of ["1:2:3:4:5:6:7:8::1", "lixo", "999.1.1.1", "::::"]) expect(clientIp(req(bad), true)).toBe("10.0.0.1");
  });

  it("tira porta e colchetes que alguns proxies acrescentam", () => {
    expect(clientIp(req("1.2.3.4:5678"), true)).toBe("1.2.3.4");
    expect(clientIp(req("[2001:db8::1]:443"), true)).toBe("2001:db8:0:0::/64");
    expect(clientIp(req("[2001:db8::1]"), true)).toBe("2001:db8:0:0::/64");
  });

  it("atrás de proxy usa a última entrada (a que o proxy acrescentou), não a forjável", () => {
    expect(clientIp(req("6.6.6.6, 1.2.3.4"), true)).toBe("1.2.3.4");
    expect(clientIp(req(undefined), true)).toBe("10.0.0.1");
  });
});

describe("chave de IP", () => {
  it("IPv4 (puro ou mapeado) fica igual; IPv6 vira o /64", () => {
    expect(ipKey("1.2.3.4")).toBe("1.2.3.4");
    expect(ipKey("::ffff:1.2.3.4")).toBe("1.2.3.4");
    expect(ipKey("2001:db8:aa:bb:1:2:3:4")).toBe("2001:db8:aa:bb::/64");
    expect(ipKey("2001:0db8:00aa:00bb::9")).toBe("2001:db8:aa:bb::/64");
    expect(ipKey("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipKey("::1")).toBe("0:0:0:0::/64");
    expect(ipKey("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
    expect(ipKey("1:2:3:4:5:6:7:8::1")).toBe("invalid"); // não lança
  });

  it("dois endereços do mesmo /64 dividem a mesma conta", () => {
    expect(ipKey("2001:db8:aa:bb::1")).toBe(ipKey("2001:db8:aa:bb:ffff::2"));
    expect(ipKey("2001:db8:aa:bb::1")).not.toBe(ipKey("2001:db8:aa:bc::1"));
  });
});
