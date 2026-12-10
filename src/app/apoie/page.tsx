import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/db";
import { purchases } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { PRICING, FOUNDER_CAP, isFounderOpen, type Currency, detectCountryFromHeaders } from "@/lib/payments";
import { CheckoutButtons } from "./CheckoutButtons";
import { PageTracking } from "./PageTracking";

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const acceptLanguage = headersList.get("accept-language") || "";
  const isPT = acceptLanguage.toLowerCase().startsWith("pt");
  
  const title = isPT ? "Apoie o Sunset Park" : "Support Sunset Park";
  const description = isPT
    ? "Ajude a manter o jogo gratuito para sempre. Adquira o Pacote Fundador com chapéus exclusivos, cores extras e selo de apoiador."
    : "Help keep the game free forever. Get the Founder Pack with exclusive hats, extra colors and supporter badge.";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: "https://playsunsetpark.com/apoie",
    },
  };
}

export default function ApoiePage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-dusk" />}>
      <ApoieContent />
    </Suspense>
  );
}

async function getFounderStats() {
  try {
    const [result] = await db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(purchases)
      .where(and(eq(purchases.product, "sunset_pass"), eq(purchases.status, "paid")));
    return result?.count || 0;
  } catch (error) {
    console.error("Failed to fetch founder stats:", error);
    return 0;
  }
}

function detectLanguage(headersList: Headers): "pt" | "en" {
  const acceptLanguage = headersList.get("accept-language") || "";
  return acceptLanguage.toLowerCase().startsWith("pt") ? "pt" : "en";
}

async function ApoieContent() {
  const headersList = await headers();
  const lang = detectLanguage(headersList);
  const paidCount = await getFounderStats();
  const founderOpen = isFounderOpen(new Date(), paidCount);

  const country = detectCountryFromHeaders(headersList);
  const isBrazil = country === "BR";
  const hasStripePix = process.env.STRIPE_PIX_BR === "1";
  const currency: Currency = isBrazil && hasStripePix ? "BRL" : "USD";
  
  const price = founderOpen ? PRICING.founder[currency] : PRICING.regular[currency];
  const priceFormatted = currency === "BRL" ? `R$ ${(price / 100).toFixed(2)}` : `US$ ${(price / 100).toFixed(2)}`;
  
  const tips = PRICING.tips[currency];
  const tipFormatted = tips.map(t => currency === "BRL" ? `R$${t / 100}` : `$${t / 100}`);

  const now = new Date();
  const deadlineDate = new Date("2026-12-21T00:00:00Z");
  const showDeadline = now < deadlineDate;
  
  const content = lang === "pt" ? {
    title: "Apoie o Sunset Park",
    free: "O jogo é gratuito para sempre",
    freeDesc: "Todas as 65 fases continuam grátis. Você não precisa pagar para jogar.",
    founderPack: "Pacote Fundador",
    whatsIncluded: "O que está incluído:",
    hat: "3 chapéus exclusivos (xerife, bandana, cowboy)",
    color: "Cores ouro e prata",
    trail: "Rastro de poeira",
    badge: "Selo de apoiador",
    founderNumber: `Fundador #${paidCount + 1}`,
    slotsLeft: founderOpen ? `${FOUNDER_CAP - paidCount} de ${FOUNDER_CAP} vagas restantes` : "Fundadores esgotados",
    deadline: showDeadline ? "até 20/12/2026" : "",
    pixButton: lang === "pt" ? `Pagar com Pix R$ ${(price / 100).toFixed(2).replace('.', ',')}` : `Pay with Pix ${priceFormatted}`,
    cardButton: lang === "pt" ? `Pagar com cartão R$ ${(price / 100).toFixed(2).replace('.', ',')}` : `Pay with card ${priceFormatted}`,
    tip: "Ou deixe uma gorjeta",
    tipAmounts: tipFormatted.map(t => t.replace('.', ',')),
    trust: "Confiança",
    trustItems: [
      "Desenvolvido por um único desenvolvedor",
      "CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA",
      "Feito com ajuda de ferramentas de IA",
      "Reembolso em 7 dias",
      "Contato: contato@playsunsetpark.com",
    ],
  } : {
    title: "Support Sunset Park",
    free: "The game is free forever",
    freeDesc: "All 65 levels stay free. You never need to pay to play.",
    founderPack: "Founder Pack",
    whatsIncluded: "What's included:",
    hat: "3 exclusive hats (sheriff, bandana, cowboy)",
    color: "Gold and silver colors",
    trail: "Dust trail",
    badge: "Supporter badge",
    founderNumber: `Founder #${paidCount + 1}`,
    slotsLeft: founderOpen ? `${FOUNDER_CAP - paidCount} of ${FOUNDER_CAP} left` : "Founders sold out",
    deadline: showDeadline ? "until Dec 20, 2026" : "",
    pixButton: `Pay with Pix ${priceFormatted}`,
    cardButton: `Pay with card ${priceFormatted}`,
    tip: "Or leave a tip",
    tipAmounts: tipFormatted,
    trust: "Trust",
    trustItems: [
      "Built by a solo developer",
      "CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA",
      "Made with help from AI tools",
      "7-day refund policy",
      "Contact: contato@playsunsetpark.com",
    ],
  };

  return (
    <main className="min-h-screen bg-dusk p-4">
      <PageTracking />
      <div className="max-w-2xl mx-auto space-y-8 py-8">
        <h1 className="font-western text-4xl text-gold text-center">{content.title}</h1>
        
        <div className="bg-plank/30 rounded-lg p-6 border border-plank-edge/30">
          <h2 className="font-western text-2xl text-sand mb-2">{content.free}</h2>
          <p className="text-dust">{content.freeDesc}</p>
        </div>

        <div className="bg-plank/30 rounded-lg p-6 border border-plank-edge/30 space-y-4">
          <div>
            <h2 className="font-western text-2xl text-gold mb-2">{content.founderPack}</h2>
            <p className="text-sm text-dust">
              {content.slotsLeft}
              {content.deadline && ` · ${content.deadline}`}
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-sand">{content.whatsIncluded}</p>
            <ul className="space-y-1 text-dust">
              <li>✓ {content.hat}</li>
              <li>✓ {content.color}</li>
              <li>✓ {content.trail}</li>
              <li>✓ {content.badge}</li>
              <li>✓ {content.founderNumber}</li>
            </ul>
          </div>

          <CheckoutButtons 
            showPix={isBrazil && hasStripePix}
            pixLabel={content.pixButton}
            cardLabel={content.cardButton}
            product="sunset_pass"
            placement="apoie"
          />
        </div>

        <div className="bg-plank/30 rounded-lg p-6 border border-plank-edge/30">
          <p className="text-sand mb-3">{content.tip}</p>
          <div className="flex gap-2">
            {tips.map((amount, i) => (
              <CheckoutButtons
                key={amount}
                showPix={false}
                cardLabel={tipFormatted[i]}
                product="tip"
                amountCents={amount}
                placement="apoie_tip"
                variant="tip"
              />
            ))}
          </div>
        </div>

        <div className="bg-plank/30 rounded-lg p-6 border border-plank-edge/30">
          <h3 className="font-western text-xl text-sand mb-3">{content.trust}</h3>
          <ul className="space-y-2 text-dust text-sm">
            {content.trustItems.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
        </div>

        <div className="text-center">
          <Link href="/" className="text-dust hover:text-sand underline">
            ← {lang === "pt" ? "Voltar" : "Back to game"}
          </Link>
        </div>
      </div>
    </main>
  );
}
