import type { Metadata } from "next";
import { Geist, Geist_Mono, Rye } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// títulos no estilo de cartaz de faroeste
const rye = Rye({
  variable: "--font-rye",
  weight: "400",
  subsets: ["latin"],
});

const siteUrl = process.env.SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  title: {
    default: "Sunset Park - Jogo Cooperativo Online",
    template: "%s | Sunset Park",
  },
  description:
    "Jogo de plataforma cooperativo online para 2 a 8 jogadores. Trabalhem juntos para resolver puzzles no Velho Oeste. Gratuito no navegador! / Online co-op puzzle platformer for 2 to 8 players.",
  keywords: [
    "jogo cooperativo online",
    "co-op game",
    "puzzle platformer",
    "jogo navegador",
    "browser game",
    "multiplayer online",
    "faroeste",
    "Wild West",
  ],
  authors: [{ name: "CODEVERSE" }],
  creator: "CODEVERSE",
  publisher: "CODEVERSE",
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
    languages: {
      "pt-BR": "/",
      en: "/",
    },
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    alternateLocale: ["en_US"],
    url: siteUrl,
    title: "Sunset Park - Jogo Cooperativo Online",
    description:
      "Jogo de plataforma cooperativo online para 2 a 8 jogadores. Trabalhem juntos para resolver puzzles no Velho Oeste!",
    siteName: "Sunset Park",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Sunset Park - Online co-op puzzle platformer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sunset Park - Jogo Cooperativo Online",
    description: "Jogo de plataforma cooperativo para 2 a 8 jogadores. Trabalhem juntos no Velho Oeste!",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: extensões do navegador (modo leitura, temas) alteram <html>/<body>
    // antes da hidratação; só vale para atributos destes dois elementos, não para os filhos.
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${rye.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
