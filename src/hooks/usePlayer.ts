"use client";

import { useEffect, useState } from "react";

interface PlayerData {
  authenticated: boolean;
  player?: {
    id: string;
    email: string;
  };
  hasSunsetPass: boolean;
  cosmetics: string[];
  equipped: {
    hat: string | null;
    trail: string | null;
    badge: boolean;
  };
  entitlementToken: string | null;
}

export function usePlayer() {
  const [player, setPlayer] = useState<PlayerData>({
    authenticated: false,
    hasSunsetPass: false,
    cosmetics: [],
    equipped: { hat: null, trail: null, badge: false },
    entitlementToken: null,
  });
  const [isLoading, setIsLoading] = useState(true);

  const fetchPlayer = async () => {
    try {
      const response = await fetch("/api/player/me");
      const data = await response.json();

      if (data.authenticated) {
        setPlayer({
          authenticated: true,
          player: data.player,
          hasSunsetPass: data.hasSunsetPass,
          cosmetics: data.cosmetics || [],
          equipped: data.equipped || { hat: null, trail: null, badge: false },
          entitlementToken: data.entitlementToken,
        });
      } else {
        setPlayer({
          authenticated: false,
          hasSunsetPass: false,
          cosmetics: [],
          equipped: { hat: null, trail: null, badge: false },
          entitlementToken: null,
        });
      }
    } catch (error) {
      console.error("Failed to fetch player:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPlayer();

    // Check for sign-in success
    const params = new URLSearchParams(window.location.search);
    if (params.get("signin") === "success" || params.get("checkout") === "success") {
      // Poll for updated entitlements
      const pollInterval = setInterval(fetchPlayer, 2000);
      setTimeout(() => clearInterval(pollInterval), 10000); // Stop after 10s
    }
  }, []);

  const refresh = () => {
    fetchPlayer();
  };

  return { ...player, isLoading, refresh };
}
