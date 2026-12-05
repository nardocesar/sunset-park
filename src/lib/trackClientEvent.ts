/**
 * Client-side analytics tracking helper.
 * Sends events to /api/analytics/track (non-blocking, fire-and-forget).
 */
export async function trackClientEvent(event: string, metadata?: Record<string, unknown>) {
  try {
    // Fire and forget - don't await or handle errors
    fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, metadata }),
      keepalive: true,
    }).catch(() => {
      // Silently ignore errors - analytics should never break the game
    });
  } catch {
    // Ignore all errors
  }
}
