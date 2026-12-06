import { describe, expect, it } from "vitest";
import { cleanMetadata } from "./analytics";

describe("cleanMetadata", () => {
  it("guarda só valores planos e curtos", () => {
    expect(cleanMetadata({ a: "x".repeat(100), b: 1, c: true, d: { e: 1 }, f: [1], g: NaN })).toEqual({
      a: "x".repeat(64),
      b: 1,
      c: true,
    });
  });

  it("descarta o que não é objeto e corta o número de chaves", () => {
    expect(cleanMetadata("x")).toBeUndefined();
    expect(cleanMetadata([1, 2])).toBeUndefined();
    expect(cleanMetadata(null)).toBeUndefined();
    const many = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, i]));
    expect(Object.keys(cleanMetadata(many)!)).toHaveLength(8);
  });
});
