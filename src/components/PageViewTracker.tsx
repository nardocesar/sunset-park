"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackClientEvent } from "@/lib/trackClientEvent";

/**
 * Client-side page view tracker that fires once per route change.
 * This helps identify real human visitors who execute JavaScript,
 * filtering out bots and prefetch requests.
 */
export function PageViewTracker() {
  const pathname = usePathname();
  const trackedPaths = useRef(new Set<string>());

  useEffect(() => {
    // Track each unique path once per session
    if (!trackedPaths.current.has(pathname)) {
      trackedPaths.current.add(pathname);
      trackClientEvent("page_view", { 
        path: pathname,
        referrer: document.referrer || undefined,
      });
    }
  }, [pathname]);

  return null;
}
