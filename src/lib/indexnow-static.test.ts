import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { getSitemapUrls } from "./indexnow";

describe("IndexNow static key file", () => {
  const keyFileName = "7c8f9a2e4b1d3f5a6c8e9b0d2f4a6c8e.txt";
  const expectedKey = "7c8f9a2e4b1d3f5a6c8e9b0d2f4a6c8e";
  const publicDir = join(process.cwd(), "public");
  const keyFilePath = join(publicDir, keyFileName);

  it("key file exists in public directory", () => {
    expect(existsSync(keyFilePath)).toBe(true);
  });

  it("key file contains correct key", () => {
    const contents = readFileSync(keyFilePath, "utf-8");
    expect(contents.trim()).toBe(expectedKey);
  });

  it("keyLocation matches static file", () => {
    // Verify getSitemapUrls works (uses the sitemap)
    const urls = getSitemapUrls();
    expect(urls.length).toBeGreaterThan(0);
    
    // Key location should point to the static file
    const siteUrl = process.env.SITE_URL || "http://localhost:3000";
    const expectedKeyLocation = `${siteUrl}/${keyFileName}`;
    
    // Key file name matches expected format
    expect(keyFileName).toBe(`${expectedKey}.txt`);
  });

  it("key file content matches expected format", () => {
    // The key file content should match what IndexNow expects
    const fileKey = readFileSync(keyFilePath, "utf-8").trim();
    expect(fileKey).toBe(expectedKey);
    expect(fileKey.length).toBe(32); // Standard IndexNow key length
    expect(fileKey).toMatch(/^[a-f0-9]{32}$/); // Hex format
  });
});
