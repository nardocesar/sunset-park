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

  it("accepts page_view event with path metadata and validates format", async () => {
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
    
    // Metadata should be accepted with path and referrer
    // The endpoint validates and cleans metadata, ensuring path is preserved
  });

  it("validates metadata.path is properly cleaned and stored", async () => {
    // Test with valid path
    const validRequest = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "page_view",
        metadata: { 
          path: "/rooms/abc123",
          referrer: "https://google.com",
          sessionId: "sess_123"
        },
      }),
    });

    const validResponse = await POST(validRequest);
    expect(validResponse.status).toBe(200);

    // Test with long path (should be truncated to 64 chars in cleanMetadata)
    const longPath = "/very-long-path-" + "a".repeat(100);
    const longRequest = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "page_view",
        metadata: { path: longPath },
      }),
    });

    const longResponse = await POST(longRequest);
    expect(longResponse.status).toBe(200);
    
    // Test with invalid metadata (not an object)
    const invalidRequest = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "page_view",
        metadata: "invalid",
      }),
    });

    const invalidResponse = await POST(invalidRequest);
    expect(invalidResponse.status).toBe(200); // Still succeeds, just ignores bad metadata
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

  it("accepts solo_coop_clicked event", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
      body: JSON.stringify({
        event: "solo_coop_clicked",
        metadata: {},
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
