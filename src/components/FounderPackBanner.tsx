"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { trackClientEvent } from "@/lib/trackClientEvent";
import { detectClientLocale, t, type Locale } from "@/lib/i18n";

const DISMISS_KEY = "founder_pack_banner_dismissed";
const DISMISS_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

function getSnapshot() {
  const clientLocale = detectClientLocale();
  const now = new Date();
  const deadlineDate = new Date("2026-12-21T03:00:00Z");
  const shouldShowDeadline = now < deadlineDate;
  
  const dismissedAt = localStorage.getItem(DISMISS_KEY);
  let shouldDismiss = true;
  if (dismissedAt) {
    const dismissTime = parseInt(dismissedAt, 10);
    if (Date.now() - dismissTime >= DISMISS_DURATION) {
      shouldDismiss = false;
    }
  } else {
    shouldDismiss = false;
  }
  
  return { dismissed: shouldDismiss, locale: clientLocale, showDeadline: shouldShowDeadline };
}

function getServerSnapshot() {
  return { dismissed: true, locale: "en" as Locale, showDeadline: false };
}

function subscribe() {
  return () => {};
}

export default function FounderPackBanner() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const handleDismiss = () => {
    const now = Date.now();
    localStorage.setItem(DISMISS_KEY, now.toString());
    window.location.reload();
  };

  if (state.dismissed) return null;

  return (
    <div className="relative w-full max-w-sm bg-gold/10 border border-gold/30 rounded-lg p-3 text-sm">
      <button
        onClick={handleDismiss}
        className="absolute top-2 right-2 text-gold hover:text-sand"
        aria-label="Dismiss"
      >
        ✕
      </button>
      <Link
        href="/apoie?src=home"
        onClick={() => trackClientEvent("pass_clicked", { placement: "home_banner" })}
        className="block pr-6 hover:opacity-80 transition-opacity"
      >
        <p className="text-gold font-western text-base">
          {t("pass.banner", state.locale)}
        </p>
        <p className="text-sand/80 mt-1">
          {t("pass.bannerPrice", state.locale)}
          {state.showDeadline && ` ${t("pass.bannerDeadline", state.locale)}`}
        </p>
      </Link>
    </div>
  );
}
