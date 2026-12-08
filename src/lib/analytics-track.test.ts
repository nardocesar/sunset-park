import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { trackPageview } from "./analytics-track";
import { db } from "@/db";
import { isBot } from "@/lib/analytics";

vi.mock("@/db", () => ({
  db: {
    insert: vi.fn(() => ({
      values: vi.fn(),
    })),
  },
}));

// Mock isBot with actual implementation
vi.mock("@/lib/analytics", async () => {
  const actual = await vi.importActual<typeof import("@/lib/analytics")>("@/lib/analytics");
  return {
    ...actual,
    // Keep the actual isBot implementation
  };
});

describe("trackPageview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("tracks valid pageview", async () => {
    await trackPageview({
      path: "/test",
      referrer: "https://example.com",
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0",
      ip: "1.2.3.4",
      country: "US",
    });

    expect(db.insert).toHaveBeenCalled();
  });

  it("filters out bot user agents", async () => {
    const botUAs = [
      "Googlebot/2.1",
      "bingbot/2.0",
      "AhrefsBot/7.0",
      "serpstatbot/2.1",
      "curl/7.68.0",
      "wget/1.20.3",
      "SemrushBot/7.0",
    ];

    for (const ua of botUAs) {
      vi.clearAllMocks();
      await trackPageview({
        path: "/test",
        referrer: null,
        userAgent: ua,
        ip: "1.2.3.4",
        country: "US",
      });

      expect(db.insert).not.toHaveBeenCalled();
    }
  });

  it("filters out old IE user agents (likely scanners)", async () => {
    await trackPageview({
      path: "/test",
      referrer: null,
      userAgent: "Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.1)",
      ip: "1.2.3.4",
      country: "US",
    });

    expect(db.insert).not.toHaveBeenCalled();
  });

  it("filters out fake iPhone OS 13_2_3 user agents (Tencent scanners)", async () => {
    await trackPageview({
      path: "/test",
      referrer: null,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X)",
      ip: "1.2.3.4",
      country: "US",
    });

    expect(db.insert).not.toHaveBeenCalled();
  });

  it("tracks legitimate mobile user agents", async () => {
    await trackPageview({
      path: "/test",
      referrer: null,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
      ip: "1.2.3.4",
      country: "US",
    });

    expect(db.insert).toHaveBeenCalled();
  });

  it("tracks legitimate desktop user agents", async () => {
    await trackPageview({
      path: "/test",
      referrer: null,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0",
      ip: "1.2.3.4",
      country: "US",
    });

    expect(db.insert).toHaveBeenCalled();
  });

  it("truncates long paths", async () => {
    const longPath = "/test" + "a".repeat(1000);
    
    // Capture the values passed to the insert
    let capturedValues: any;
    vi.mocked(db.insert).mockReturnValue({
      values: vi.fn((vals) => {
        capturedValues = vals;
        return Promise.resolve();
      }),
    } as any);
    
    await trackPageview({
      path: longPath,
      referrer: null,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0",
      ip: "1.2.3.4",
      country: "US",
    });

    expect(db.insert).toHaveBeenCalled();
    expect(capturedValues).toBeDefined();
    expect(capturedValues.path.length).toBe(512); // MAX_PATH
    expect(capturedValues.path.startsWith("/test")).toBe(true);
  });
});
