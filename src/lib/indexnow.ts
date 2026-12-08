/**
 * IndexNow submission helper
 * https://www.indexnow.org/documentation
 */

function getIndexNowKey(): string {
  return process.env.INDEXNOW_KEY || "7c8f9a2e4b1d3f5a6c8e9b0d2f4a6c8e";
}

function getSiteUrl(): string {
  return process.env.SITE_URL || "http://localhost:3000";
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production" && process.env.SITE_URL !== undefined;
}

/**
 * Get all URLs from sitemap
 */
export function getSitemapUrls(): string[] {
  const siteUrl = getSiteUrl();
  
  // Static URLs from sitemap
  return [
    siteUrl,
    `${siteUrl}/solo`,
    `${siteUrl}/terms`,
    `${siteUrl}/privacy`,
    `${siteUrl}/contact`,
  ];
}

/**
 * Submit URLs to IndexNow API
 * https://api.indexnow.org/indexnow
 */
export async function submitToIndexNow(urls: string[]): Promise<{ success: boolean; error?: string }> {
  // Skip in development
  if (!isProduction()) {
    console.log("[IndexNow] Skipped: not in production");
    return { success: true };
  }

  const key = getIndexNowKey();
  const host = new URL(getSiteUrl()).hostname;
  const keyLocation = `${getSiteUrl()}/${key}.txt`;

  try {
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        host,
        key,
        keyLocation,
        urlList: urls,
      }),
    });

    if (response.ok || response.status === 202) {
      console.log(`[IndexNow] Successfully submitted ${urls.length} URLs`);
      return { success: true };
    }

    const errorText = await response.text().catch(() => "Unknown error");
    console.error(`[IndexNow] Submission failed: ${response.status} ${errorText}`);
    return { success: false, error: `HTTP ${response.status}: ${errorText}` };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[IndexNow] Network error:`, errorMsg);
    return { success: false, error: errorMsg };
  }
}

/**
 * Submit sitemap to IndexNow (non-blocking, once per boot)
 * Call this on application startup
 */
export async function submitSitemapToIndexNow(): Promise<void> {
  // Run in background, don't block startup
  setImmediate(async () => {
    try {
      const urls = getSitemapUrls();
      await submitToIndexNow(urls);
    } catch (error) {
      // Failures only logged, never throw
      console.error("[IndexNow] Startup submission failed:", error);
    }
  });
}
