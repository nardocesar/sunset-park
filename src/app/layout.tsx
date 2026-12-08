import type { Metadata } from "next";
import { Geist, Geist_Mono, Rye } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { PageViewTracker } from "@/components/PageViewTracker";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Western poster-style titles
const rye = Rye({
  variable: "--font-rye",
  weight: "400",
  subsets: ["latin"],
});

const siteUrl = process.env.SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  title: {
    default: "Sunset Park - Free Online Co-op Game",
    template: "%s | Sunset Park",
  },
  description:
    "Free online co-op puzzle platformer for 2 to 8 players. Work together to solve puzzles in the Wild West. Play directly in your browser!",
  keywords: [
    "co-op game",
    "online co-op",
    "puzzle platformer",
    "browser game",
    "multiplayer online",
    "free game",
    "Wild West",
    "teamwork game",
  ],
  authors: [{ name: "CODEVERSE" }],
  creator: "CODEVERSE",
  publisher: "CODEVERSE",
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    title: "Sunset Park - Free Online Co-op Game",
    description:
      "Free online co-op puzzle platformer for 2 to 8 players. Work together to solve puzzles in the Wild West!",
    siteName: "Sunset Park",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Sunset Park - Free Online Co-op Puzzle Platformer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sunset Park - Free Online Co-op Game",
    description: "Free online co-op puzzle platformer for 2 to 8 players. Work together in the Wild West!",
    images: ["/opengraph-image"],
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
    apple: "/apple-icon",
  },
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: browser extensions (reading mode, themes) modify <html>/<body>
    // before hydration; only applies to these two elements' attributes, not their children.
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${rye.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <Suspense fallback={null}>
          <PageViewTracker />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
