import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { trackPageview } from "@/lib/analytics";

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
  // Track pageviews asynchronously (non-blocking)
  if (shouldTrackPageview(request)) {
    // Fire and forget - don't await to avoid blocking the response
    trackPageview(request).catch(console.error);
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
