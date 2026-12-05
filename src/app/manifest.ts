import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sunset Park - Jogo Cooperativo Online",
    short_name: "Sunset Park",
    description:
      "Jogo de plataforma cooperativo online para 2 a 8 jogadores. Trabalhem juntos para resolver puzzles no Velho Oeste!",
    start_url: "/",
    display: "standalone",
    background_color: "#1c1917",
    theme_color: "#f97316",
    orientation: "landscape",
    icons: [
      {
        src: "/opengraph-image",
        sizes: "1200x630",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
