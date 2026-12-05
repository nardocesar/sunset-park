"use client";

import { useState, useEffect } from "react";
import { t, type Locale } from "@/lib/i18n";

interface SunsetPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  locale: Locale;
  isAuthenticated: boolean;
  hasSunsetPass: boolean;
  onSignInClick: () => void;
}

export default function SunsetPassModal({
  isOpen,
  onClose,
  locale,
  isAuthenticated,
  hasSunsetPass,
  onSignInClick,
}: SunsetPassModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleBuy = async () => {
    if (!isAuthenticated) {
      onClose();
      onSignInClick();
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create checkout");
      }

      // Redirect to Abacate Pay checkout
      window.location.href = data.checkoutUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="relative w-full max-w-2xl rounded-lg bg-dusk/95 border-2 border-gold p-8 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-sand/60 hover:text-sand transition-colors text-2xl"
          aria-label="Close"
        >
          ✕
        </button>

        <div className="text-center mb-6">
          <h2 className="font-western text-5xl text-gold mb-2">{t("pass.title", locale)}</h2>
          <p className="text-3xl font-western text-yellow-300">{t("pass.price", locale)}</p>
        </div>

        <p className="text-center text-lg text-sand mb-8">{t("pass.description", locale)}</p>

        <div className="grid md:grid-cols-2 gap-4 mb-8">
          <div className="bg-plank border-2 border-plank-edge rounded-lg p-4">
            <div className="text-4xl mb-2">🤠</div>
            <h3 className="font-semibold text-gold mb-1">{t("pass.features.hats", locale)}</h3>
            <p className="text-sm text-sand/80">
              {locale === "pt" ? "Chapéu de xerife, bandana e cowboy" : "Sheriff, bandana, and cowboy hats"}
            </p>
          </div>

          <div className="bg-plank border-2 border-plank-edge rounded-lg p-4">
            <div className="text-4xl mb-2">🎨</div>
            <h3 className="font-semibold text-gold mb-1">{t("pass.features.colors", locale)}</h3>
            <p className="text-sm text-sand/80">
              {locale === "pt" ? "Cores douradas e prateadas exclusivas" : "Exclusive gold and silver colors"}
            </p>
          </div>

          <div className="bg-plank border-2 border-plank-edge rounded-lg p-4">
            <div className="text-4xl mb-2">⭐</div>
            <h3 className="font-semibold text-gold mb-1">{t("pass.features.badge", locale)}</h3>
            <p className="text-sm text-sand/80">
              {locale === "pt"
                ? "Distintivo de apoiador visível no lobby"
                : "Supporter badge visible in the lobby"}
            </p>
          </div>

          <div className="bg-plank border-2 border-plank-edge rounded-lg p-4">
            <div className="text-4xl mb-2">🔒</div>
            <h3 className="font-semibold text-gold mb-1">{t("pass.features.privateRooms", locale)}</h3>
            <p className="text-sm text-sand/80">
              {locale === "pt" ? "Salas privadas com nomes personalizados" : "Private rooms with custom names"}
            </p>
          </div>
        </div>

        {hasSunsetPass ? (
          <div className="bg-green-900/30 border border-green-700 rounded-lg p-4 text-center">
            <p className="text-green-400 font-semibold">{t("pass.alreadyOwned", locale)}</p>
          </div>
        ) : (
          <>
            {error && (
              <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 mb-4">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <button
              onClick={handleBuy}
              disabled={isLoading}
              className="w-full rounded bg-gold px-6 py-4 font-western text-2xl text-dusk hover:bg-yellow-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "..." : t("pass.buy", locale)}
            </button>

            {!isAuthenticated && (
              <p className="text-center text-sm text-sand/60 mt-4">
                {locale === "pt"
                  ? "Você será solicitado a entrar com seu email"
                  : "You'll be asked to sign in with your email"}
              </p>
            )}

            <p className="text-center text-xs text-sand/60 mt-4">
              {locale === "pt"
                ? "Pagamento único via Pix • Processado por Abacate Pay"
                : "One-time payment via Pix • Processed by Abacate Pay"}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
