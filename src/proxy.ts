import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { trackPageview } from "@/lib/analytics-track";

function shouldTrackPageview(request: NextRequest): boolean {
  if (request.method !== "GET") {
    return false;
  }

  const pathname = request.nextUrl.pathname;
  
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || pathname.startsWith("/room/")) {
    return false;
  }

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

export async function proxy(request: NextRequest) {
  if (shouldTrackPageview(request)) {
    const userAgent = request.headers.get("user-agent");
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip");
    const country = request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country") || null;

    trackPageview({
      path: request.nextUrl.pathname,
      referrer: request.headers.get("referer") || null,
      utmSource: request.nextUrl.searchParams.get("utm_source"),
      utmMedium: request.nextUrl.searchParams.get("utm_medium"),
      utmCampaign: request.nextUrl.searchParams.get("utm_campaign"),
      userAgent,
      ip,
      country,
    }).catch((error) => {
      console.error("Analytics proxy tracking error:", error);
      if (error instanceof Error) {
        console.error("Error cause:", error.cause);
        console.error("Error stack:", error.stack);
      }
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|apple-icon|opengraph-image|manifest|.*\\.svg|.*\\.png|.*\\.jpg|.*\\.jpeg|.*\\.gif|.*\\.webp).*)",
  ],
};
