import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { trackPageview } from "@/lib/analytics-track";
import { ipLimiter, requestIp } from "@/lib/requestGuard";

const perIp = ipLimiter(60_000, 30);

function shouldTrackPageview(request: NextRequest): boolean {
  // Skip HEAD requests
  if (request.method === "HEAD") {
    return false;
  }
  
  if (request.method !== "GET") {
    return false;
  }

  const pathname = request.nextUrl.pathname;
  
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || pathname.startsWith("/room/")) {
    return false;
  }

  const headers = request.headers;
  const accept = headers.get("accept") || "";
  const secFetchDest = headers.get("sec-fetch-dest");
  
  // Skip Next.js Router prefetch and RSC requests
  // Prefetch/RSC indicators: text/x-component accept, specific headers, or sec-fetch-dest: empty without HTML accept
  // Real page loads: sec-fetch-dest: document with text/html accept
  if (
    headers.get("next-router-prefetch") || 
    headers.get("next-router-state-tree") ||
    headers.get("purpose") === "prefetch" ||
    headers.get("sec-purpose") === "prefetch" ||
    headers.get("rsc") ||
    request.nextUrl.searchParams.has("_rsc") ||
    accept.includes("text/x-component") ||
    (secFetchDest === "empty")
  ) {
    return false;
  }

  return true;
}

/**
 * Strip trailing punctuation from URLs that came from text with trailing punctuation.
 * Example: Reddit mobile apps link to /solo. (with period) -> redirect to /solo
 */
function shouldRedirectTrailingPunctuation(request: NextRequest): string | null {
  const pathname = request.nextUrl.pathname;

  // Skip API routes, Next.js internal routes, and files with real extensions
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    /\.[a-z0-9]+$/i.test(pathname) // Has a file extension like .txt, .json, .png
  ) {
    return null;
  }

  // Check for trailing punctuation: . , ) ! ? ; : and quotes (both encoded and unencoded)
  // URL-encoded: %22 = " %27 = ' %28 = ( %29 = ) %2C = , %3A = : %3B = ; %3F = ?
  const trailingPunctuation = /([.,)!?;:"']|%22|%27|%29|%2C|%3A|%3B|%3F)+$/i;
  const match = pathname.match(trailingPunctuation);
  if (match) {
    const cleanPath = pathname.slice(0, -match[0].length);
    // If we stripped everything (e.g. "/." -> "/"), keep the slash
    return cleanPath || "/";
  }

  return null;
}

export async function proxy(request: NextRequest) {
  // First check for trailing punctuation redirect
  const cleanPath = shouldRedirectTrailingPunctuation(request);
  if (cleanPath !== null) {
    const url = request.nextUrl.clone();
    url.pathname = cleanPath;
    // Preserve query string
    return NextResponse.redirect(url, 301);
  }

  // cada GET de página grava uma linha: um IP martelando o site não enche a tabela
  if (shouldTrackPageview(request) && perIp(request.headers)) {
    const userAgent = request.headers.get("user-agent");
    const ip = requestIp(request.headers);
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
