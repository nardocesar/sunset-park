"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { trackClientEvent } from "@/lib/trackClientEvent";
import { detectClientLocale, t, type Locale } from "@/lib/i18n";

const DISMISS_KEY = "founder_pack_banner_dismissed";
const DISMISS_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function subscribeDismiss(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function isDismissed() {
  const dismissedAt = localStorage.getItem(DISMISS_KEY);
  if (dismissedAt) {
    const dismissTime = parseInt(dismissedAt, 10);
    return Date.now() - dismissTime < DISMISS_DURATION;
  }
  return false;
}

function getLocale() {
  return detectClientLocale();
}

function getShowDeadline() {
  const now = new Date();
  const deadlineDate = new Date("2026-12-21T03:00:00Z");
  return now < deadlineDate;
}

export default function FounderPackBanner() {
  const dismissed = useSyncExternalStore(subscribeDismiss, isDismissed, () => true);
  const locale = useSyncExternalStore(() => () => {}, getLocale, () => "en" as Locale);
  const showDeadline = useSyncExternalStore(() => () => {}, getShowDeadline, () => false);

  const handleDismiss = () => {
    const now = Date.now();
    localStorage.setItem(DISMISS_KEY, now.toString());
    notifyListeners();
  };

  if (dismissed) return null;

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
          {t("pass.banner", locale)}
        </p>
        <p className="text-sand/80 mt-1">
          {t("pass.bannerPrice", locale)}
          {showDeadline && ` ${t("pass.bannerDeadline", locale)}`}
        </p>
      </Link>
    </div>
  );
}
