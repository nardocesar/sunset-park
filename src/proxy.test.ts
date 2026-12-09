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

describe("proxy trailing punctuation redirect", () => {
  it("redirects /solo. to /solo", async () => {
    const request = new NextRequest("http://localhost:3000/solo.", {
      method: "GET",
    });

    const response = await proxy(request);
    
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("http://localhost:3000/solo");
  });

  it("redirects /room/ABCD) to /room/ABCD", async () => {
    const request = new NextRequest("http://localhost:3000/room/ABCD)", {
      method: "GET",
    });

    const response = await proxy(request);
    
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("http://localhost:3000/room/ABCD");
  });

  it("redirects /. to / (if not normalized)", async () => {
    // Note: Some browsers/clients normalize "/." to "/" automatically
    // but we should handle it if it comes through
    const request = new NextRequest("http://localhost:3000/.", {
      method: "GET",
    });

    const response = await proxy(request);
    
    // NextRequest might normalize /. to / already
    // If pathname is already "/", don't expect redirect
    if (request.nextUrl.pathname === "/.") {
      expect(response.status).toBe(301);
      expect(response.headers.get("location")).toBe("http://localhost:3000/");
    } else {
      // Already normalized, pass through
      expect(response.status).toBe(200);
    }
  });

  it("preserves query string when redirecting", async () => {
    const request = new NextRequest("http://localhost:3000/solo.?utm_source=reddit", {
      method: "GET",
    });

    const response = await proxy(request);
    
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("http://localhost:3000/solo?utm_source=reddit");
  });

  it("strips multiple trailing punctuation marks (URL-encoded)", async () => {
    const request = new NextRequest("http://localhost:3000/solo.\"", {
      method: "GET",
    });

    const response = await proxy(request);
    
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("http://localhost:3000/solo");
  });

  it("does not redirect API routes with trailing punctuation", async () => {
    const request = new NextRequest("http://localhost:3000/api/test.", {
      method: "GET",
    });

    const response = await proxy(request);
    
    // Should pass through (not redirect)
    expect(response.status).toBe(200);
  });

  it("does not redirect files with real extensions", async () => {
    const request = new NextRequest("http://localhost:3000/document.pdf", {
      method: "GET",
    });

    const response = await proxy(request);
    
    // Should pass through (not redirect) - .pdf is a real extension
    expect(response.status).toBe(200);
  });

  it("does not redirect paths without trailing punctuation", async () => {
    const request = new NextRequest("http://localhost:3000/solo", {
      method: "GET",
      headers: {
        "sec-fetch-dest": "document",
        "accept": "text/html",
      },
    });

    const response = await proxy(request);
    
    // Should pass through to analytics (not redirect)
    expect(response.status).toBe(200);
  });

  it("handles all specified punctuation marks", async () => {
    const cases = [
      { mark: ".", expected: "http://localhost:3000/solo" },
      { mark: ",", expected: "http://localhost:3000/solo" },
      { mark: ")", expected: "http://localhost:3000/solo" },
      { mark: "!", expected: "http://localhost:3000/solo" },
      { mark: "?", expected: "http://localhost:3000/solo?" }, // ? starts query string
      { mark: ";", expected: "http://localhost:3000/solo" },
      { mark: ":", expected: "http://localhost:3000/solo" },
    ];
    
    for (const { mark, expected } of cases) {
      const request = new NextRequest(`http://localhost:3000/solo${mark}`, {
        method: "GET",
      });

      const response = await proxy(request);
      
      if (mark === "?") {
        // ? is treated as query string start, not part of pathname
        expect(response.status).toBe(200);
      } else {
        expect(response.status).toBe(301);
        expect(response.headers.get("location")).toBe(expected);
      }
    }
  });
});
