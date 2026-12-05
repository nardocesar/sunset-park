import { NextResponse } from "next/server";
import type { NextRequest, NextFetchEvent } from "next/server";

function shouldTrackPageview(request: NextRequest): boolean {
  // Only track GET requests
  if (request.method !== "GET") {
    return false;
  }

  const pathname = request.nextUrl.pathname;
  
  // Skip API routes, Next.js internals, and room pages
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || pathname.startsWith("/room/")) {
    return false;
  }

  // Skip Next.js prefetch and RSC requests
  const headers = request.headers;
  if (
    headers.get("next-router-prefetch") || 
    headers.get("purpose") === "prefetch" ||
    headers.get("rsc") ||
    request.nextUrl.searchParams.has("_rsc")
  ) {
    return false;
  }

  return true;
}

export async function middleware(request: NextRequest, event: NextFetchEvent) {
  // Track pageviews by forwarding to Node.js API route (edge-safe, no DB imports)
  if (shouldTrackPageview(request)) {
    // Use request.nextUrl.origin to get the correct internal URL under custom server.ts
    // This resolves to the actual server origin (e.g., http://localhost:8080 or production URL)
    const apiUrl = new URL("/api/analytics/pageview", request.nextUrl.origin);
    
    // Use event.waitUntil to ensure fetch completes before request finishes
    event.waitUntil(
      fetch(apiUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": request.headers.get("user-agent") || "",
          "x-forwarded-for": request.headers.get("x-forwarded-for") || "",
          "x-real-ip": request.headers.get("x-real-ip") || "",
          "cf-ipcountry": request.headers.get("cf-ipcountry") || "",
          "x-vercel-ip-country": request.headers.get("x-vercel-ip-country") || "",
        },
        body: JSON.stringify({
          path: request.nextUrl.pathname,
          referrer: request.headers.get("referer") || null,
          utmSource: request.nextUrl.searchParams.get("utm_source"),
          utmMedium: request.nextUrl.searchParams.get("utm_medium"),
          utmCampaign: request.nextUrl.searchParams.get("utm_campaign"),
        }),
      }).catch((error) => {
        // Log errors for debugging but don't throw - analytics should never break the site
        console.error("Analytics fetch error:", error);
      })
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, apple-icon, opengraph-image, manifest (metadata files)
     * - public files (.svg, .png, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|apple-icon|opengraph-image|manifest|.*\\.svg|.*\\.png|.*\\.jpg|.*\\.jpeg|.*\\.gif|.*\\.webp).*)",
  ],
};
