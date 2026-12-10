"use client";

import { useEffect } from "react";

export function PageTracking() {
  useEffect(() => {
    // Track support page view
    fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "support_page_viewed",
        metadata: {},
      }),
    }).catch(() => {
      // Fail silently
    });
  }, []);

  return null;
}
