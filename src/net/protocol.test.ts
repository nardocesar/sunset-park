import { describe, expect, it } from "vitest";
import { cleanNick, parseClientMsg } from "./protocol";

const parse = (m: unknown) => parseClientMsg(JSON.stringify(m));

describe("protocolo", () => {
  it("aceita mensagens válidas", () => {
    expect(parse({ t: "join", code: null, nick: " Ana ", token: null })).toEqual({ t: "join", code: null, nick: "Ana", token: null });
    expect(parse({ t: "join", code: "ABCD", nick: "Bia", token: "x" })).toEqual({ t: "join", code: "ABCD", nick: "Bia", token: "x" });
    expect(parse({ t: "cowboy", dir: -1 })).toEqual({ t: "cowboy", dir: -1 });
    expect(parse({ t: "pick", slug: "12-3" })).toEqual({ t: "pick", slug: "12-3" });
    expect(parse({ t: "pick", slug: "random" })).toEqual({ t: "pick", slug: "random" });
    expect(parse({ t: "input", f: 120, bits: 15 })).toEqual({ t: "input", f: 120, bits: 15 });
    expect(parse({ t: "ping", at: 12.5 })).toEqual({ t: "ping", at: 12.5 });
    for (const t of ["start", "toLobby", "restart", "resync"]) expect(parse({ t })).toEqual({ t });
  });

  it("recusa mensagens inválidas", () => {
    expect(parseClientMsg("not json")).toBeNull();
    expect(parseClientMsg("null")).toBeNull();
    expect(parseClientMsg(" ".repeat(600))).toBeNull();
    expect(parse({ t: "nope" })).toBeNull();
    expect(parse({ t: "join", code: "ABIO", nick: "Ana", token: null })).toBeNull(); // I e O fora do alfabeto
    expect(parse({ t: "join", code: "abcd", nick: "Ana", token: null })).toBeNull();
    expect(parse({ t: "join", code: null, nick: "", token: null })).toBeNull();
    expect(parse({ t: "join", code: null, nick: "x".repeat(17), token: null })).toBeNull();
    expect(parse({ t: "join", code: null, nick: "Ana", token: "x".repeat(65) })).toBeNull();
    expect(parse({ t: "cowboy", dir: 2 })).toBeNull();
    expect(parse({ t: "pick", slug: "../etc" })).toBeNull();
    expect(parse({ t: "input", f: -1, bits: 0 })).toBeNull();
    expect(parse({ t: "input", f: 1.5, bits: 0 })).toBeNull();
    expect(parse({ t: "input", f: 1, bits: 16 })).toBeNull();
    expect(parse({ t: "ping", at: "x" })).toBeNull();
  });

  it("apelido: tira controle e espaços das pontas; 1 a 16 caracteres", () => {
    expect(cleanNick("  Zé\u0007 ")).toBe("Zé");
    expect(cleanNick("   ")).toBeNull();
    expect(cleanNick("<b>Ana</b>")).toBe("<b>Ana</b>"); // HTML vira texto na UI, não é removido
  });

  it("apelido sem caracteres invisíveis que enganam a leitura", () => {
    expect(cleanNick("Ana\u202Eoir")).toBe("Anaoir"); // inversão de direção
    expect(cleanNick("A\u200Bn\uFEFFa")).toBe("Ana"); // largura zero
    expect(cleanNick("\u200B\u200D")).toBeNull(); // só invisível
    expect(cleanNick("Ana\u2028Bia")).toBe("AnaBia"); // quebra de linha Unicode
    expect(cleanNick("Ana \t  Bia")).toBe("Ana Bia");
    expect(cleanNick("👩\u200D🚀 Ana")).toBe("👩\u200D🚀 Ana"); // emoji composto continua
    const england = "🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}";
    expect(cleanNick(england)).toBe(england); // bandeira com tags continua
    expect(cleanNick("\u3164\u3164")).toBeNull(); // letras que se desenham em branco
    expect(cleanNick("\u2800")).toBeNull();
    expect(cleanNick("A\u115Fna")).toBe("Ana");
    expect(cleanNick("Ana\u{E0020}\u{E0041}")).toBe("Ana"); // tags fora de bandeira
    expect(cleanNick("A\u200Dna")).toBe("Ana"); // ZWJ fora de emoji
    expect(cleanNick("👨\u200D👩\u200D👧")).toBe("👨\u200D👩\u200D👧"); // família continua
    expect(cleanNick("❤\uFE0F\u200D🔥")).toBe("❤\uFE0F\u200D🔥"); // com seletor de variação
  });

  it("nome de sala vem limpo, e inválido some sem derrubar o join", () => {
    const join = { t: "join", code: null, nick: "Ana", token: null };
    expect(parse({ ...join, customName: "  Sala\u202E  do  Oeste " })).toMatchObject({ customName: "Sala do Oeste" });
    expect(parse({ ...join, customName: "x".repeat(33) })).not.toHaveProperty("customName");
    expect(parse({ ...join, customName: "\u200B\u3164" })).not.toHaveProperty("customName");
    expect(parse({ ...join, customName: 42 })).not.toHaveProperty("customName");
  });

  it("join mais gordo cabe: entitlement de 700 caracteres e nome de 32", () => {
    const m = parse({ t: "join", code: null, nick: "x".repeat(16), token: "t".repeat(64), entitlement: "e".repeat(700), customName: "n".repeat(32) });
    expect(m).toMatchObject({ entitlement: "e".repeat(700), customName: "n".repeat(32) });
  });
});

