import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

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

export async function middleware(request: NextRequest) {
  // Track pageviews by forwarding to Node.js API route (edge-safe, no DB imports)
  if (shouldTrackPageview(request)) {
    const url = new URL("/api/analytics/pageview", request.url);
    
    // Fire and forget - don't await to avoid blocking the response
    fetch(url, {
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
    }).catch(() => {
      // Silently ignore fetch errors - analytics should never break the site
    });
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
