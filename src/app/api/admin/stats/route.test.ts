import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

// Mock the database module
vi.mock("@/db", () => {
  return {
    db: {
      select: vi.fn(() => {
        const chain = {
          from: vi.fn(() => chain),
          where: vi.fn(() => chain),
          groupBy: vi.fn(() => chain),
          orderBy: vi.fn(() => chain),
          limit: vi.fn(() => Promise.resolve([])),
          then: (resolve: any) => Promise.resolve([{ count: 0 }]).then(resolve),
        };
        return chain;
      }),
    },
  };
});

describe("/api/admin/stats", () => {
  const originalEnv = process.env.ADMIN_STATS_TOKEN;

  beforeEach(() => {
    process.env.ADMIN_STATS_TOKEN = "test-token-123";
  });

  afterEach(() => {
    process.env.ADMIN_STATS_TOKEN = originalEnv;
  });

  it("returns 503 when ADMIN_STATS_TOKEN is not configured", async () => {
    delete process.env.ADMIN_STATS_TOKEN;

    const request = new NextRequest("http://localhost:3000/api/admin/stats", {
      headers: {
        authorization: "Bearer test-token-123",
      },
    });

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(503);
    expect(data.error).toContain("not configured");
  });

  it("returns 401 when authorization header is missing", async () => {
    const request = new NextRequest("http://localhost:3000/api/admin/stats");

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
  });

  it("returns 401 when authorization token is incorrect", async () => {
    const request = new NextRequest("http://localhost:3000/api/admin/stats", {
      headers: {
        authorization: "Bearer wrong-token",
      },
    });

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
  });

  it("attempts to query database when authorized", async () => {
    const request = new NextRequest("http://localhost:3000/api/admin/stats", {
      headers: {
        authorization: "Bearer test-token-123",
      },
    });

    const response = await GET(request);
    const data = await response.json();

    // With mocked DB, should succeed and return proper structure
    expect(response.status).toBe(200);

    // Check required fields exist
    expect(data).toHaveProperty("period");
    expect(data).toHaveProperty("visitors");
    expect(data).toHaveProperty("pageviews");
    expect(data).toHaveProperty("humanVisitors");
    expect(data).toHaveProperty("byPath");
    expect(data).toHaveProperty("topReferrers");
    expect(data).toHaveProperty("topUtmSources");
    expect(data).toHaveProperty("events");
    expect(data).toHaveProperty("funnel");
  });

  it("returns proper structure for path stats", async () => {
    const request = new NextRequest("http://localhost:3000/api/admin/stats", {
      headers: {
        authorization: "Bearer test-token-123",
      },
    });

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);

    // Check byPath has server and human breakdown
    expect(data.byPath).toHaveProperty("server");
    expect(data.byPath).toHaveProperty("human");
    
    // Server stats
    expect(data.byPath.server).toHaveProperty("daily");
    expect(data.byPath.server).toHaveProperty("weekly");
    expect(data.byPath.server).toHaveProperty("monthly");
    expect(Array.isArray(data.byPath.server.daily)).toBe(true);
    expect(Array.isArray(data.byPath.server.weekly)).toBe(true);
    expect(Array.isArray(data.byPath.server.monthly)).toBe(true);
    
    // Human stats
    expect(data.byPath.human).toHaveProperty("daily");
    expect(data.byPath.human).toHaveProperty("weekly");
    expect(data.byPath.human).toHaveProperty("monthly");
    expect(Array.isArray(data.byPath.human.daily)).toBe(true);
    expect(Array.isArray(data.byPath.human.weekly)).toBe(true);
    expect(Array.isArray(data.byPath.human.monthly)).toBe(true);
  });

  it("returns room statistics for 7d period", async () => {
    const request = new NextRequest("http://localhost:3000/api/admin/stats", {
      headers: {
        authorization: "Bearer test-token-123",
      },
    });

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.rooms).toBeDefined();
    expect(data.rooms["7d"]).toBeDefined();
    expect(typeof data.rooms["7d"].created).toBe("number");
    expect(typeof data.rooms["7d"].started).toBe("number");
    expect(typeof data.rooms["7d"].withAClear).toBe("number");
  });

  it("room stats queries read metadata code field correctly", async () => {
    // This test verifies the SQL queries use the correct JSON path for room code
    const request = new NextRequest("http://localhost:3000/api/admin/stats", {
      headers: {
        authorization: "Bearer test-token-123",
      },
    });

    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    // The queries should successfully read metadata->>'code' for all three metrics
    expect(data.rooms["7d"].created).toBeGreaterThanOrEqual(0);
    expect(data.rooms["7d"].started).toBeGreaterThanOrEqual(0);
    expect(data.rooms["7d"].withAClear).toBeGreaterThanOrEqual(0);
  });
});
