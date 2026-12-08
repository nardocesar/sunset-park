import { describe, it, expect, beforeEach, afterEach } from "vitest";
import robots from "./robots";

describe("robots.txt", () => {
  const originalEnv = process.env.SITE_URL;

  beforeEach(() => {
    process.env.SITE_URL = "https://playsunsetpark.com";
  });

  afterEach(() => {
    if (originalEnv) {
      process.env.SITE_URL = originalEnv;
    } else {
      delete process.env.SITE_URL;
    }
  });

  it("allows Bingbot and all crawlers", () => {
    const robotsTxt = robots();

    // userAgent: "*" allows all crawlers including Bingbot
    expect(robotsTxt.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          userAgent: "*",
          allow: "/",
        }),
      ])
    );
  });

  it("disallows room and API routes", () => {
    const robotsTxt = robots();

    expect(robotsTxt.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          disallow: expect.arrayContaining(["/room/*", "/api/*"]),
        }),
      ])
    );
  });

  it("points to sitemap", () => {
    const robotsTxt = robots();

    expect(robotsTxt.sitemap).toBe("https://playsunsetpark.com/sitemap.xml");
  });

  it("uses correct site URL", () => {
    process.env.SITE_URL = "https://example.com";

    const robotsTxt = robots();

    expect(robotsTxt.sitemap).toBe("https://example.com/sitemap.xml");
  });
});
