/**
 * Next.js instrumentation hook
 * Runs once per server startup
 * https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */

export async function register() {
  // Only run on server
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { submitSitemapToIndexNow } = await import("@/lib/indexnow");
    
    // Submit sitemap to IndexNow on startup (non-blocking)
    await submitSitemapToIndexNow();
  }
}
