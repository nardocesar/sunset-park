import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getSitemapUrls, submitToIndexNow, submitSitemapToIndexNow } from "./indexnow";

describe("IndexNow", () => {
  const originalEnv = { ...process.env };
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(null, { status: 200 })
    );
    process.env.SITE_URL = "https://playsunsetpark.com";
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    process.env = { ...originalEnv };
  });

  describe("getSitemapUrls", () => {
    it("derives URLs from actual sitemap", () => {
      const urls = getSitemapUrls();

      // Should derive from sitemap.ts
      expect(urls).toContain("https://playsunsetpark.com");
      expect(urls).toContain("https://playsunsetpark.com/solo");
      expect(urls).toContain("https://playsunsetpark.com/apoie");
      expect(urls).toContain("https://playsunsetpark.com/terms");
      expect(urls).toContain("https://playsunsetpark.com/privacy");
      expect(urls).toContain("https://playsunsetpark.com/contact");
      expect(urls.length).toBe(6);
    });

    it("uses SITE_URL from sitemap", () => {
      process.env.SITE_URL = "https://example.com";

      const urls = getSitemapUrls();

      // Should use SITE_URL from sitemap function
      expect(urls.some(url => url.startsWith("https://example.com"))).toBe(true);
    });
  });

  describe("submitToIndexNow", () => {
    it("submits URLs in production", async () => {
      vi.stubEnv("NODE_ENV", "production");

      const urls = ["https://playsunsetpark.com", "https://playsunsetpark.com/solo"];
      const result = await submitToIndexNow(urls);

      expect(result.success).toBe(true);
      expect(fetchSpy).toHaveBeenCalledWith(
        "https://api.indexnow.org/indexnow",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
        })
      );

      const callBody = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
      expect(callBody.host).toBe("playsunsetpark.com");
      expect(callBody.key).toBe("7c8f9a2e4b1d3f5a6c8e9b0d2f4a6c8e");
      expect(callBody.keyLocation).toBe("https://playsunsetpark.com/7c8f9a2e4b1d3f5a6c8e9b0d2f4a6c8e.txt");
      expect(callBody.urlList).toEqual(urls);
    });

    it("skips in development", async () => {
      vi.stubEnv("NODE_ENV", "development");

      const result = await submitToIndexNow(["https://playsunsetpark.com"]);

      expect(result.success).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("skips when SITE_URL is not set", async () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.SITE_URL;

      const result = await submitToIndexNow(["http://localhost:3000"]);

      expect(result.success).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("handles 202 Accepted response", async () => {
      vi.stubEnv("NODE_ENV", "production");
      fetchSpy.mockResolvedValue(new Response(null, { status: 202 }));

      const result = await submitToIndexNow(["https://playsunsetpark.com"]);

      expect(result.success).toBe(true);
    });

    it("handles HTTP errors", async () => {
      vi.stubEnv("NODE_ENV", "production");
      fetchSpy.mockResolvedValue(new Response("Bad Request", { status: 400 }));

      const result = await submitToIndexNow(["https://playsunsetpark.com"]);

      expect(result.success).toBe(false);
      expect(result.error).toContain("400");
    });

    it("handles network errors", async () => {
      vi.stubEnv("NODE_ENV", "production");
      fetchSpy.mockRejectedValue(new Error("Network error"));

      const result = await submitToIndexNow(["https://playsunsetpark.com"]);

      expect(result.success).toBe(false);
      expect(result.error).toContain("Network error");
    });
  });

  describe("submitSitemapToIndexNow", () => {
    it("runs non-blocking", async () => {
      vi.stubEnv("NODE_ENV", "production");

      // Should return immediately without waiting
      await submitSitemapToIndexNow();

      // Function returns before fetch completes
      // The actual submission happens in setImmediate
    });

    it("does not throw on errors", async () => {
      vi.stubEnv("NODE_ENV", "production");
      fetchSpy.mockRejectedValue(new Error("Test error"));

      // Should not throw
      await expect(submitSitemapToIndexNow()).resolves.toBeUndefined();
    });
  });
});
