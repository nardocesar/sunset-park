"use client";

import { useEffect, useRef } from "react";
import { trackClientEvent } from "@/lib/trackClientEvent";

/**
 * Client-side page view tracker that fires once per page load.
 * This helps identify real human visitors who execute JavaScript,
 * filtering out bots and prefetch requests.
 */
export function PageViewTracker() {
  const tracked = useRef(false);

  useEffect(() => {
    if (!tracked.current) {
      tracked.current = true;
      trackClientEvent("page_view", { 
        path: window.location.pathname,
        referrer: document.referrer || undefined,
      });
    }
  }, []);

  return null;
}
