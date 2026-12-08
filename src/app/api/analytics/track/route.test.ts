import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { NextRequest } from "next/server";

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
  cleanMetadata: vi.fn((data) => data),
}));

vi.mock("@/lib/requestGuard", () => ({
  ipLimiter: () => () => true,
}));

describe("/api/analytics/track", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("accepts page_view event", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "page_view",
        metadata: { path: "/solo" },
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("accepts page_view event with path metadata", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "page_view",
        metadata: { path: "/solo", referrer: "https://example.com" },
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("accepts solo_opened event", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "solo_opened",
        metadata: {},
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("accepts solo_start_clicked event", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "solo_start_clicked",
        metadata: {},
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("accepts solo_started event", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "solo_started",
        metadata: {},
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("accepts solo_completed event", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "solo_completed",
        metadata: { timeMs: 15000 },
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("accepts pass_clicked event", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "pass_clicked",
        metadata: {},
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
  });

  it("rejects unknown events", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "unknown_event",
        metadata: {},
      }),
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe("Invalid event name");
  });
});
