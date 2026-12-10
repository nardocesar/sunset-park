"use client";

import { useState } from "react";

interface CheckoutButtonsProps {
  showPix: boolean;
  pixLabel?: string;
  cardLabel: string;
  product: "sunset_pass" | "tip";
  amountCents?: number;
  placement: string;
  variant?: "default" | "tip";
}

export function CheckoutButtons({ 
  showPix, 
  pixLabel, 
  cardLabel, 
  product, 
  amountCents, 
  placement,
  variant = "default"
}: CheckoutButtonsProps) {
  const [loading, setLoading] = useState<"pix" | "card" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCheckout(method: "pix" | "card") {
    setLoading(method);
    setError(null);

    // Track checkout CTA click
    if (product === "tip") {
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "tip_clicked",
          metadata: { amountCents, placement },
        }),
      }).catch(() => {});
    } else {
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "checkout_cta_clicked",
          metadata: { product, placement },
        }),
      }).catch(() => {});
    }

    try {
      const body: Record<string, unknown> = { product, placement };
      if (product !== "tip") body.method = method;

      if (amountCents) {
        body.amountCents = amountCents;
      }

      const response = await fetch("/api/checkout/guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(response.status === 429 ? "Too many attempts, try again in a few minutes" : data.error || "Checkout failed");
      }

      const data = await response.json();
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        throw new Error("No checkout URL received");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setLoading(null);
    }
  }

  if (variant === "tip") {
    return (
      <>
        <button
          onClick={() => handleCheckout("card")}
          disabled={loading !== null}
          className="rounded border-2 border-gold px-4 py-2 text-gold hover:bg-gold/10 disabled:opacity-50"
        >
          {loading === "card" ? "..." : cardLabel}
        </button>
        {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3 pt-4">
      {showPix && pixLabel && (
        <button
          onClick={() => handleCheckout("pix")}
          disabled={loading !== null}
          className="w-full rounded bg-gold px-6 py-3 font-western text-lg text-dusk hover:bg-gold/90 disabled:opacity-50"
        >
          {loading === "pix" ? "Loading..." : pixLabel}
        </button>
      )}
      <button
        onClick={() => handleCheckout("card")}
        disabled={loading !== null}
        className="w-full rounded bg-gold px-6 py-3 font-western text-lg text-dusk hover:bg-gold/90 disabled:opacity-50"
      >
        {loading === "card" ? "Loading..." : cardLabel}
      </button>
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
    </div>
  );
}
