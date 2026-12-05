import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { trackPageview } from "@/lib/analytics";

export async function middleware(request: NextRequest) {
  // Track pageviews asynchronously (non-blocking)
  if (request.method === "GET" && !request.nextUrl.pathname.startsWith("/api/")) {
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
