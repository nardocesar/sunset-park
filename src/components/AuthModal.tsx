"use client";

import { useState } from "react";
import { t, type Locale } from "@/lib/i18n";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  locale: Locale;
}

export default function AuthModal({ isOpen, onClose, locale }: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/magic-link/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        // 429 (muitos pedidos) e 503 (login fora do ar) trazem a explicação no corpo
        const data = await response.json().catch(() => null);
        throw new Error(typeof data?.error === "string" ? data.error : "Failed to send magic link");
      }

      setIsSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="relative w-full max-w-md rounded-lg bg-dusk/95 border-2 border-plank-edge p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-sand/60 hover:text-sand transition-colors"
          aria-label="Close"
        >
          ✕
        </button>

        <h2 className="font-western text-3xl text-gold mb-6">{t("auth.signIn", locale)}</h2>

        {!isSent ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-sand mb-2">{t("auth.email", locale)}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded border-2 border-plank-edge bg-plank px-3 py-2 text-sand placeholder:text-sand/40"
                placeholder="você@exemplo.com / you@example.com"
              />
            </div>

            {error && <p className="text-sm text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded bg-gold px-4 py-3 font-western text-xl text-dusk hover:bg-yellow-500 transition-colors disabled:opacity-50"
            >
              {isLoading ? "..." : t("auth.sendLink", locale)}
            </button>
          </form>
        ) : (
          <div className="space-y-4 text-sand">
            <div className="rounded bg-green-900/30 border border-green-700 p-4">
              <p className="font-semibold text-green-400 mb-2">{t("auth.checkEmail", locale)}</p>
              <p className="text-sm text-sand/80">{t("auth.linkSent", locale)}</p>
            </div>
            <button
              onClick={onClose}
              className="w-full rounded bg-plank border-2 border-plank-edge px-4 py-2 text-sand hover:bg-plank-edge transition-colors"
            >
              OK
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
