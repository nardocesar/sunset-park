import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sunset Park - Free Online Co-op Game",
    short_name: "Sunset Park",
    description:
      "Free online co-op puzzle platformer for 2 to 8 players. Work together to solve puzzles in the Wild West!",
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
