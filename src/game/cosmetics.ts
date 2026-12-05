// Cosmetics system for Sunset Pass

export type CosmeticType = "hat" | "color" | "trail";

export interface Cosmetic {
  id: string;
  type: CosmeticType;
  name: string;
  namePt: string;
  free: boolean;
}

export const COSMETICS: Cosmetic[] = [
  // Hats (Sunset Pass)
  { id: "hat_sheriff", type: "hat", name: "Sheriff Hat", namePt: "Chapéu de Xerife", free: false },
  { id: "hat_bandana", type: "hat", name: "Bandana", namePt: "Bandana", free: false },
  { id: "hat_cowboy", type: "hat", name: "Cowboy Hat", namePt: "Chapéu de Cowboy", free: false },

  // Colors (Sunset Pass)
  { id: "color_gold", type: "color", name: "Gold", namePt: "Dourado", free: false },
  { id: "color_silver", type: "color", name: "Silver", namePt: "Prateado", free: false },

  // Trails (Sunset Pass)
  { id: "trail_dust", type: "trail", name: "Dust Trail", namePt: "Rastro de Poeira", free: false },
];

// Map cosmetic IDs to rendering data
export function getCosmeticRenderData(cosmeticId: string) {
  if (cosmeticId.startsWith("hat_")) {
    // Hat sprites (simple ASCII art on top of player)
    const hats: Record<string, string> = {
      hat_sheriff: "⭐", // Sheriff star
      hat_bandana: "🔴", // Red bandana
      hat_cowboy: "🤠", // Cowboy hat emoji
    };
    return { type: "hat", sprite: hats[cosmeticId] || "" };
  }

  if (cosmeticId.startsWith("color_")) {
    // Color overrides for player sprite
    const colors: Record<string, string> = {
      color_gold: "#FFD700",
      color_silver: "#C0C0C0",
    };
    return { type: "color", color: colors[cosmeticId] || null };
  }

  if (cosmeticId.startsWith("trail_")) {
    return { type: "trail", enabled: true };
  }

  return null;
}

// Get cosmetics by type
export function getCosmeticsByType(type: CosmeticType): Cosmetic[] {
  return COSMETICS.filter((c) => c.type === type);
}

// Check if cosmetic requires Sunset Pass
export function requiresSunsetPass(cosmeticId: string): boolean {
  const cosmetic = COSMETICS.find((c) => c.id === cosmeticId);
  return cosmetic ? !cosmetic.free : true;
}
