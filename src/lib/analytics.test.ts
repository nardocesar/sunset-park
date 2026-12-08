import { describe, it, expect } from "vitest";
import { isBot, cleanMetadata } from "./analytics";

describe("isBot", () => {
  it("returns false for null user agent", () => {
    expect(isBot(null)).toBe(false);
  });

  it("detects common bot patterns", () => {
    const bots = [
      "Mozilla/5.0 (compatible; Googlebot/2.1)",
      "Mozilla/5.0 (compatible; bingbot/2.0)",
      "curl/7.68.0",
      "wget/1.20.3",
    ];

    for (const ua of bots) {
      expect(isBot(ua)).toBe(true);
    }
  });

  it("detects scanner bots", () => {
    const scanners = [
      "Mozilla/5.0 (compatible; AhrefsBot/7.0)",
      "Mozilla/5.0 (compatible; serpstatbot/2.1)",
      "Mozilla/5.0 (compatible; SemrushBot/7.0)",
      "Mozilla/5.0 (compatible; MJ12bot/v1.4.8)",
      "Mozilla/5.0 (compatible; DotBot/1.2)",
      "Mozilla/5.0 (compatible; BLEXBot/1.0)",
      "Mozilla/5.0 (compatible; PetalBot)",
      "Mozilla/5.0 (compatible; Bytespider)",
    ];

    for (const ua of scanners) {
      expect(isBot(ua)).toBe(true);
    }
  });

  it("detects old/fake IE user agents", () => {
    expect(isBot("Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.1)")).toBe(true);
    expect(isBot("Mozilla/4.0 (compatible; MSIE 5.5; Windows 98)")).toBe(true);
  });

  it("detects fake iPhone OS 13_2_3 from Tencent scanners", () => {
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X)")).toBe(true);
  });

  it("allows legitimate browser user agents", () => {
    const legitimate = [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
      "Mozilla/5.0 (X11; Linux x86_64) Firefox/120.0",
    ];

    for (const ua of legitimate) {
      expect(isBot(ua)).toBe(false);
    }
  });
});

describe("cleanMetadata", () => {
  it("cleans valid metadata", () => {
    const result = cleanMetadata({ path: "/solo", count: 42, enabled: true });
    expect(result).toEqual({ path: "/solo", count: 42, enabled: true });
  });

  it("truncates long strings", () => {
    const longString = "a".repeat(100);
    const result = cleanMetadata({ key: longString });
    expect(result?.key).toHaveLength(64);
  });

  it("limits number of keys", () => {
    const many = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`key${i}`, i]));
    const result = cleanMetadata(many);
    expect(Object.keys(result || {}).length).toBeLessThanOrEqual(8);
  });

  it("filters out invalid types", () => {
    const result = cleanMetadata({ str: "ok", obj: { nested: true }, arr: [1, 2], fn: () => {} });
    expect(result).toEqual({ str: "ok" });
  });

  it("returns undefined for non-objects", () => {
    expect(cleanMetadata(null)).toBeUndefined();
    expect(cleanMetadata([])).toBeUndefined();
    expect(cleanMetadata("string")).toBeUndefined();
    expect(cleanMetadata(42)).toBeUndefined();
  });
});
