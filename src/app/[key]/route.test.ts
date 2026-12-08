import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

describe("IndexNow key file route", () => {
  const originalEnv = process.env.INDEXNOW_KEY;

  beforeEach(() => {
    process.env.INDEXNOW_KEY = "test-key-123";
  });

  afterEach(() => {
    if (originalEnv) {
      process.env.INDEXNOW_KEY = originalEnv;
    } else {
      delete process.env.INDEXNOW_KEY;
    }
  });

  it("serves key file for correct key", async () => {
    const request = new NextRequest("http://localhost:3000/test-key-123.txt");
    const params = Promise.resolve({ key: "test-key-123" });

    const response = await GET(request, { params });
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/plain");
    expect(text).toBe("test-key-123");
  });

  it("returns 404 for incorrect key", async () => {
    const request = new NextRequest("http://localhost:3000/wrong-key.txt");
    const params = Promise.resolve({ key: "wrong-key" });

    const response = await GET(request, { params });

    expect(response.status).toBe(404);
  });

  it("caches key file response", async () => {
    const request = new NextRequest("http://localhost:3000/test-key-123.txt");
    const params = Promise.resolve({ key: "test-key-123" });

    const response = await GET(request, { params });

    expect(response.headers.get("Cache-Control")).toContain("public");
    expect(response.headers.get("Cache-Control")).toContain("max-age=86400");
  });

  it("uses default key when env var not set", async () => {
    delete process.env.INDEXNOW_KEY;

    const defaultKey = "7c8f9a2e4b1d3f5a6c8e9b0d2f4a6c8e";
    const request = new NextRequest(`http://localhost:3000/${defaultKey}.txt`);
    const params = Promise.resolve({ key: defaultKey });

    const response = await GET(request, { params });
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).toBe(defaultKey);
  });
});
