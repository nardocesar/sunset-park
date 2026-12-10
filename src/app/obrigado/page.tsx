import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { purchases } from "@/db/schema";
import { getStripeClient } from "@/lib/stripe";

export const metadata = {
  title: "Thank You - Sunset Park",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ session_id?: string }> };

export default function ObrigadoPage(props: Props) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-dusk" />}>
      <ObrigadoContent {...props} />
    </Suspense>
  );
}

function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

type State =
  | { kind: "invalid" }
  | { kind: "expired" }
  | { kind: "processing"; email?: string }
  | { kind: "paid"; email?: string; product: string; founderNumber: number | null };

async function load(sessionId: string | undefined): Promise<State> {
  if (!sessionId || !/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return { kind: "invalid" };
  try {
    const session = await getStripeClient().checkout.sessions.retrieve(sessionId);
    if (session.status === "expired") return { kind: "expired" };
    const email = session.customer_details?.email ? maskEmail(session.customer_details.email) : undefined;
    const product = session.metadata?.product || "sunset_pass";
    if (session.payment_status !== "paid") return { kind: "processing", email };
    let founderNumber: number | null = null;
    try {
      const [p] = await db
        .select({ founderNumber: purchases.founderNumber })
        .from(purchases)
        .where(eq(purchases.stripeCheckoutId, session.id))
        .limit(1);
      founderNumber = p?.founderNumber ?? null;
    } catch (error) {
      console.error("obrigado: founder lookup failed", error);
    }
    return { kind: "paid", email, product, founderNumber };
  } catch (error) {
    console.error("obrigado: session lookup failed", error);
    return { kind: "invalid" };
  }
}

async function ObrigadoContent({ searchParams }: Props) {
  const [{ session_id }, h] = await Promise.all([searchParams, headers()]);
  const pt = (h.get("accept-language") || "").toLowerCase().startsWith("pt");
  const state = await load(session_id);

  let title: string;
  let lines: (string | React.ReactNode)[];
  if (state.kind === "paid" && state.product === "tip") {
    title = pt ? "Obrigado pela gorjeta!" : "Thanks for the tip!";
    lines = [pt ? "Seu apoio mantém o Sunset Park no ar." : "Your support keeps Sunset Park running."];
  } else if (state.kind === "paid") {
    title = pt ? "Obrigado!" : "Thank you!";
    lines = [
      pt ? "Seu Pacote Fundador está ativo." : "Your Founder Pack is active.",
      ...(state.founderNumber ? [pt ? `Você é o Fundador #${state.founderNumber}.` : `You are Founder #${state.founderNumber}.`] : []),
      state.email
        ? pt
          ? `Enviamos um link de acesso para ${state.email}. Abra para entrar e usar os cosméticos.`
          : `We sent an access link to ${state.email}. Open it to sign in and use your cosmetics.`
        : pt
          ? "Enviamos um link de acesso para o e-mail do pagamento."
          : "We sent an access link to your payment email.",
    ];
  } else if (state.kind === "processing") {
    title = pt ? "Pagamento em processamento" : "Payment processing";
    lines = [
      pt
        ? "Assim que o pagamento for confirmado (Pix leva alguns instantes), enviamos o link de acesso"
        : "As soon as the payment is confirmed, we will send the access link",
      state.email ? (pt ? `para ${state.email}.` : `to ${state.email}.`) : pt ? "para o e-mail do pagamento." : "to your payment email.",
    ];
  } else if (state.kind === "expired") {
    title = pt ? "Sessão expirada" : "Session expired";
    lines = [
      <>
        {pt ? "Este link de pagamento expirou. " : "This payment link has expired. "}
        <Link href="/apoie" className="text-gold hover:underline">
          {pt ? "Voltar para a página de apoio" : "Back to the support page"}
        </Link>
        {pt ? " para fazer um novo." : " to create a new one."}
      </>
    ];
  } else {
    title = pt ? "Não encontramos este pagamento" : "We couldn't find this payment";
    lines = [pt ? "Se você pagou, escreva para contato@playsunsetpark.com." : "If you paid, write to contato@playsunsetpark.com."];
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-dusk p-4">
      <div className="max-w-md space-y-6 text-center">
        <h1 className="font-western text-4xl text-gold">{title}</h1>
        <div className="space-y-3 text-sand">
          {lines.map((l, i) => (
            <p key={i} className={i === 0 ? "text-xl" : "text-dust"}>
              {l}
            </p>
          ))}
        </div>
        <div className="pt-4">
          <Link href="/" className="inline-block rounded bg-gold px-8 py-3 font-western text-lg text-dusk hover:bg-gold/90">
            {pt ? "Jogar" : "Start Playing"}
          </Link>
        </div>
      </div>
    </main>
  );
}
