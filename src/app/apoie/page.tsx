import { headers } from "next/headers";
import Link from "next/link";
import { db } from "@/db";
import { purchases } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { PRICING, FOUNDER_CAP, FOUNDER_DEADLINE, isFounderOpen, type Currency } from "@/lib/payments";

export const metadata = {
  title: "Support Sunset Park",
  description: "Get the Founder Pack with exclusive hats, colors, trail, and more",
};

// Allow blocking route - we need headers() for language/country detection
export const instant = false;

async function getFounderStats() {
  const [result] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(purchases)
    .where(eq(purchases.product, "sunset_pass"));
  return result?.count || 0;
}

function detectLanguage(headersList: Headers): "pt" | "en" {
  const acceptLanguage = headersList.get("accept-language") || "";
  return acceptLanguage.toLowerCase().startsWith("pt") ? "pt" : "en";
}

export default async function ApoiePage() {
  const headersList = await headers();
  const lang = detectLanguage(headersList);
  const paidCount = await getFounderStats();
  const founderOpen = isFounderOpen(new Date(), paidCount);

  const country = headersList.get("cf-ipcountry") || headersList.get("x-vercel-ip-country");
  const isBrazil = country === "BR";
  const hasStripePix = process.env.STRIPE_PIX_BR === "1";
  const currency: Currency = isBrazil && hasStripePix ? "BRL" : "USD";
  
  const price = founderOpen ? PRICING.founder[currency] : PRICING.regular[currency];
  const priceFormatted = currency === "BRL" ? `R$ ${(price / 100).toFixed(2)}` : `US$ ${(price / 100).toFixed(2)}`;
  
  const tips = PRICING.tips[currency];
  const tipFormatted = tips.map(t => currency === "BRL" ? `R$${t / 100}` : `$${t / 100}`);

  const content = lang === "pt" ? {
    title: "Apoie o Sunset Park",
    free: "O jogo é gratuito para sempre",
    freeDesc: "Todas as 65 fases continuam grátis. Você não precisa pagar para jogar.",
    foundedPack: "Pacote Fundador",
    whatsIncluded: "O que está incluído:",
    hat: "Chapéus exclusivos",
    color: "Cores especiais",
    trail: "Rastro dourado",
    star: "Estrela no lobby",
    privateRoom: "Sala privada nomeada",
    founderNumber: `Fundador #${paidCount + 1}`,
    slotsLeft: founderOpen ? `${FOUNDER_CAP - paidCount} de ${FOUNDER_CAP} vagas restantes` : "Fundadores esgotados",
    deadline: "até 20/12/2026",
    pixButton: `Pagar com Pix ${priceFormatted}`,
    cardButton: `Pagar com cartão ${priceFormatted}`,
    tip: "Ou deixe uma gorjeta",
    tipAmounts: tipFormatted,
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
    hat: "Exclusive hats",
    color: "Special colors",
    trail: "Golden trail",
    star: "Star in lobby",
    privateRoom: "Named private room",
    founderNumber: `Founder #${paidCount + 1}`,
    slotsLeft: founderOpen ? `${FOUNDER_CAP - paidCount} of ${FOUNDER_CAP} left` : "Founders sold out",
    deadline: "until Dec 20, 2026",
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
      <div className="max-w-2xl mx-auto space-y-8 py-8">
        <h1 className="font-western text-4xl text-gold text-center">{content.title}</h1>
        
        <div className="bg-plank/30 rounded-lg p-6 border border-plank-edge/30">
          <h2 className="font-western text-2xl text-sand mb-2">{content.free}</h2>
          <p className="text-dust">{content.freeDesc}</p>
        </div>

        <div className="bg-plank/30 rounded-lg p-6 border border-plank-edge/30 space-y-4">
          <div>
            <h2 className="font-western text-2xl text-gold mb-2">{content.founderPack}</h2>
            <p className="text-sm text-dust">{content.slotsLeft} · {content.deadline}</p>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-sand">{content.whatsIncluded}</p>
            <ul className="space-y-1 text-dust">
              <li>✓ {content.hat}</li>
              <li>✓ {content.color}</li>
              <li>✓ {content.trail}</li>
              <li>✓ {content.star}</li>
              <li>✓ {content.privateRoom}</li>
              <li>✓ {content.founderNumber}</li>
            </ul>
          </div>

          <div className="flex flex-col gap-3 pt-4">
            {isBrazil && hasStripePix && (
              <form action="/api/checkout/guest" method="POST">
                <input type="hidden" name="product" value="sunset_pass" />
                <input type="hidden" name="placement" value="apoie" />
                <button type="submit" className="w-full rounded bg-gold px-6 py-3 font-western text-lg text-dusk hover:bg-gold/90">
                  {content.pixButton}
                </button>
              </form>
            )}
            <form action="/api/checkout/guest" method="POST">
              <input type="hidden" name="product" value="sunset_pass" />
              <input type="hidden" name="placement" value="apoie" />
              <button type="submit" className="w-full rounded bg-gold px-6 py-3 font-western text-lg text-dusk hover:bg-gold/90">
                {content.cardButton}
              </button>
            </form>
          </div>
        </div>

        <div className="bg-plank/30 rounded-lg p-6 border border-plank-edge/30">
          <p className="text-sand mb-3">{content.tip}</p>
          <div className="flex gap-2">
            {tips.map((amount, i) => (
              <form key={amount} action="/api/checkout/guest" method="POST">
                <input type="hidden" name="product" value="tip" />
                <input type="hidden" name="amountCents" value={amount} />
                <input type="hidden" name="placement" value="apoie_tip" />
                <button type="submit" className="rounded border-2 border-gold px-4 py-2 text-gold hover:bg-gold/10">
                  {tipFormatted[i]}
                </button>
              </form>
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
