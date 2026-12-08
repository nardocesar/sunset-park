import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

describe("proxy middleware", () => {
  it("does not track API routes", async () => {
    const request = new NextRequest("http://localhost:3000/api/analytics/track", {
      method: "POST",
    });

    const response = await proxy(request);
    
    expect(response.status).toBe(200);
  });

  it("does not track Next.js internal routes", async () => {
    const request = new NextRequest("http://localhost:3000/_next/static/file.js", {
      method: "GET",
    });

    const response = await proxy(request);
    
    expect(response.status).toBe(200);
  });

  it("tracks normal page views", async () => {
    const request = new NextRequest("http://localhost:3000/solo", {
      method: "GET",
      headers: {
        "sec-fetch-dest": "document",
        "accept": "text/html",
      },
    });

    const response = await proxy(request);
    
    expect(response.status).toBe(200);
  });
});
