"use client";

import { useState, useEffect } from "react";
import { t, type Locale } from "@/lib/i18n";

type PaymentProvider = "abacatepay" | "stripe";

interface ProvidersAvailability {
  abacatepay: boolean;
  stripe: boolean;
}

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
  const [provider, setProvider] = useState<PaymentProvider | null>(null);
  const [providersAvailable, setProvidersAvailable] = useState<ProvidersAvailability | null>(null);

  useEffect(() => {
    if (isOpen && !providersAvailable) {
      fetch("/api/payments/providers")
        .then((res) => res.json())
        .then((data) => {
          setProvidersAvailable(data);
          // Auto-select provider if only one is available
          if (data.stripe && !data.abacatepay) {
            setProvider("stripe");
          } else if (data.abacatepay && !data.stripe) {
            setProvider("abacatepay");
          }
        })
        .catch(() => {
          // Fallback to assuming stripe is available
          setProvidersAvailable({ abacatepay: false, stripe: true });
          setProvider("stripe");
        });
    }
  }, [isOpen, providersAvailable]);

  if (!isOpen) return null;

  const handleBuy = async (selectedProvider?: PaymentProvider) => {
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
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          provider: selectedProvider || provider,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create checkout");
      }

      // Redirect to checkout (AbacatePay or Stripe)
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

            {/* Payment method selection */}
            {providersAvailable && (providersAvailable.abacatepay || providersAvailable.stripe) && (
              <div className="mb-6">
                {providersAvailable.abacatepay && providersAvailable.stripe && (
                  <h3 className="text-gold font-semibold mb-3 text-center">{t("pass.paymentMethod", locale)}</h3>
                )}
                <div className={`grid gap-4 ${providersAvailable.abacatepay && providersAvailable.stripe ? "md:grid-cols-2" : "grid-cols-1"}`}>
                  {providersAvailable.abacatepay && (
                    <button
                      onClick={() => setProvider("abacatepay")}
                      className={`rounded-lg border-2 p-4 transition-all ${
                        provider === "abacatepay"
                          ? "border-gold bg-gold/10"
                          : "border-plank-edge bg-plank hover:border-gold/50"
                      }`}
                    >
                      <div className="text-2xl mb-1">🇧🇷</div>
                      <div className="font-semibold text-sand">{t("pass.paymentPix", locale)}</div>
                    </button>
                  )}

                  {providersAvailable.stripe && (
                    <button
                      onClick={() => setProvider("stripe")}
                      className={`rounded-lg border-2 p-4 transition-all ${
                        provider === "stripe"
                          ? "border-gold bg-gold/10"
                          : "border-plank-edge bg-plank hover:border-gold/50"
                      }`}
                    >
                      <div className="text-2xl mb-1">💳</div>
                      <div className="font-semibold text-sand">
                        {providersAvailable.abacatepay 
                          ? t("pass.paymentCard", locale)
                          : t("pass.paymentCardOnly", locale)}
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={() => handleBuy()}
              disabled={isLoading || !provider}
              className="w-full rounded bg-gold px-6 py-4 font-western text-2xl text-dusk hover:bg-yellow-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading
                ? "..."
                : provider === "abacatepay"
                  ? t("pass.buy", locale)
                  : provider === "stripe"
                    ? t("pass.buyCard", locale)
                    : locale === "pt"
                      ? "Escolha a forma de pagamento"
                      : "Choose payment method"}
            </button>

            {!isAuthenticated && (
              <p className="text-center text-sm text-sand/60 mt-4">
                {locale === "pt"
                  ? "Você será solicitado a entrar com seu email"
                  : "You'll be asked to sign in with your email"}
              </p>
            )}

            <p className="text-center text-xs text-sand/60 mt-4">
              {provider === "abacatepay"
                ? t("pass.processorAbacate", locale)
                : provider === "stripe"
                  ? t("pass.processorStripe", locale)
                  : ""}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
