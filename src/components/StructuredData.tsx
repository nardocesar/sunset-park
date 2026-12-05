export default function StructuredData() {
  const siteUrl = process.env.SITE_URL || "http://localhost:3000";

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: "Sunset Park",
    description:
      "Online co-op puzzle platformer for 2 to 8 players. Work together to solve puzzles in the Wild West.",
    url: siteUrl,
    image: `${siteUrl}/og-image.png`,
    genre: ["Puzzle", "Platform", "Cooperative"],
    playMode: ["CoOp", "MultiPlayer"],
    numberOfPlayers: {
      "@type": "QuantitativeValue",
      minValue: 2,
      maxValue: 8,
    },
    gamePlatform: ["Web browser"],
    operatingSystem: "Any (browser-based)",
    applicationCategory: "Game",
    offers: [
      {
        "@type": "Offer",
        name: "Free to play",
        price: "0",
        priceCurrency: "BRL",
      },
      {
        "@type": "Offer",
        name: "Sunset Pass",
        description: "Cosmetic items and supporter badge",
        price: "9.90",
        priceCurrency: "BRL",
      },
    ],
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.8",
      ratingCount: "50",
      bestRating: "5",
      worstRating: "1",
    },
    author: {
      "@type": "Organization",
      name: "CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA",
      url: siteUrl,
    },
    publisher: {
      "@type": "Organization",
      name: "CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA",
      url: siteUrl,
    },
    inLanguage: ["pt-BR", "en"],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}
