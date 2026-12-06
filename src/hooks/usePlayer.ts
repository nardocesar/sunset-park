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
    let mounted = true;

    const loadPlayer = async () => {
      try {
        const response = await fetch("/api/player/me");
        const data = await response.json();

        if (!mounted) return;

        if (data.authenticated) {
          setPlayer({
            authenticated: true,
            player: data.player,
            hasSunsetPass: data.hasSunsetPass,
            cosmetics: data.cosmetics || [],
            equipped: data.equipped || { hat: null, trail: null, badge: false },
            entitlementToken: data.entitlementToken,
          });
          // Store entitlement token in localStorage for WebSocket
          if (data.entitlementToken) {
            try {
              localStorage.setItem("entitlement_token", data.entitlementToken);
            } catch (e) {
              console.error("Failed to store entitlement token:", e);
            }
          }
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
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    // Initial load
    void loadPlayer();

    // Check for sign-in success and poll for updates
    const params = new URLSearchParams(window.location.search);
    if (params.get("signin") === "success" || params.get("checkout") === "success") {
      const pollInterval = setInterval(() => {
        void loadPlayer();
      }, 2000);
      setTimeout(() => clearInterval(pollInterval), 10000);
      return () => {
        mounted = false;
        clearInterval(pollInterval);
      };
    }

    return () => {
      mounted = false;
    };
  }, []);

  const refresh = () => {
    fetchPlayer();
  };

  return { ...player, isLoading, refresh };
}
