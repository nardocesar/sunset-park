"use client";

import { useState } from "react";
import { getCosmeticsByType, type CosmeticType } from "@/game/cosmetics";
import type { Locale } from "@/lib/i18n";

interface CosmeticsPickerProps {
  ownedCosmetics: string[];
  equipped: {
    hat: string | null;
    trail: string | null;
  };
  locale: Locale;
  onEquip: (type: CosmeticType, cosmeticId: string | null) => Promise<void>;
}

export default function CosmeticsPicker({ ownedCosmetics, equipped, locale, onEquip }: CosmeticsPickerProps) {
  const [activeTab, setActiveTab] = useState<CosmeticType>("hat");
  const [isUpdating, setIsUpdating] = useState(false);

  const handleEquip = async (cosmeticId: string | null) => {
    setIsUpdating(true);
    try {
      await onEquip(activeTab, cosmeticId);
    } finally {
      setIsUpdating(false);
    }
  };

  const cosmetics = getCosmeticsByType(activeTab);
  const currentEquipped = activeTab === "hat" ? equipped.hat : activeTab === "trail" ? equipped.trail : null;

  return (
    <div className="bg-dusk/95 border-2 border-gold rounded-lg p-6">
      <h3 className="font-western text-2xl text-gold mb-4">
        {locale === "pt" ? "Seus Cosméticos" : "Your Cosmetics"}
      </h3>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setActiveTab("hat")}
          className={`px-4 py-2 rounded font-semibold transition-colors ${
            activeTab === "hat" ? "bg-gold text-dusk" : "bg-plank text-sand border border-plank-edge"
          }`}
        >
          🤠 {locale === "pt" ? "Chapéus" : "Hats"}
        </button>
        <button
          onClick={() => setActiveTab("color")}
          className={`px-4 py-2 rounded font-semibold transition-colors ${
            activeTab === "color" ? "bg-gold text-dusk" : "bg-plank text-sand border border-plank-edge"
          }`}
        >
          🎨 {locale === "pt" ? "Cores" : "Colors"}
        </button>
        <button
          onClick={() => setActiveTab("trail")}
          className={`px-4 py-2 rounded font-semibold transition-colors ${
            activeTab === "trail" ? "bg-gold text-dusk" : "bg-plank text-sand border border-plank-edge"
          }`}
        >
          ✨ {locale === "pt" ? "Rastros" : "Trails"}
        </button>
      </div>

      {/* Cosmetics grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {/* None option */}
        <button
          onClick={() => handleEquip(null)}
          disabled={isUpdating}
          className={`p-4 rounded border-2 transition-colors ${
            currentEquipped === null
              ? "border-gold bg-gold/20"
              : "border-plank-edge bg-plank hover:bg-plank-edge"
          } ${isUpdating ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          <div className="text-3xl mb-2">∅</div>
          <div className="text-sm text-sand">{locale === "pt" ? "Nenhum" : "None"}</div>
        </button>

        {cosmetics.map((cosmetic) => {
          const owned = ownedCosmetics.includes(cosmetic.id);
          const isEquipped = currentEquipped === cosmetic.id;

          return (
            <button
              key={cosmetic.id}
              onClick={() => owned && handleEquip(cosmetic.id)}
              disabled={!owned || isUpdating}
              className={`p-4 rounded border-2 transition-colors ${
                isEquipped
                  ? "border-gold bg-gold/20"
                  : owned
                    ? "border-plank-edge bg-plank hover:bg-plank-edge"
                    : "border-plank-edge bg-plank/50 cursor-not-allowed"
              } ${isUpdating ? "opacity-50" : ""}`}
            >
              <div className="text-3xl mb-2">{cosmetic.type === "hat" ? "🤠" : cosmetic.type === "color" ? "🎨" : "✨"}</div>
              <div className="text-sm text-sand">{locale === "pt" ? cosmetic.namePt : cosmetic.name}</div>
              {!owned && (
                <div className="text-xs text-gold mt-1">🔒 {locale === "pt" ? "Sunset Pass" : "Sunset Pass"}</div>
              )}
              {isEquipped && <div className="text-xs text-gold mt-1">✓ {locale === "pt" ? "Equipado" : "Equipped"}</div>}
            </button>
          );
        })}
      </div>

      {ownedCosmetics.length === 0 && (
        <p className="text-center text-sand/60 mt-6">
          {locale === "pt"
            ? "Compre o Sunset Pass para desbloquear cosméticos exclusivos!"
            : "Buy the Sunset Pass to unlock exclusive cosmetics!"}
        </p>
      )}
    </div>
  );
}
