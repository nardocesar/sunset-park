import { Metadata } from "next";
import Link from "next/link";
import { isProviderEnabled } from "@/lib/payments";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Sunset Park Terms of Use",
};

export default function TermsPage() {
  const abacateEnabled = isProviderEnabled("abacatepay");
  const stripeEnabled = isProviderEnabled("stripe");
  const stripePix = process.env.STRIPE_PIX_BR === "1";
  
  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-100 to-orange-50 py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-8">
        <Link href="/" className="text-orange-600 hover:text-orange-700 mb-6 inline-block">
          ← Back
        </Link>

        <h1 className="text-4xl font-bold text-orange-900 mb-8">Terms of Use</h1>

        <section>

          <div className="prose prose-orange max-w-none space-y-4 text-gray-700">
            <p className="text-sm text-gray-500">Last updated: December 5, 2026</p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">1. Acceptance of Terms</h3>
            <p>
              By accessing and using Sunset Park (&quot;the Game&quot;), you agree to these Terms of Use. If you do
              not agree, do not use the Game.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">2. Service Description</h3>
            <p>
              Sunset Park is an online co-op puzzle platformer for 2 to 8 players. The game is free to play, with
              optional cosmetic purchases available through the &quot;Sunset Pass&quot;.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">3. User Account</h3>
            <p>
              To access premium features, you may create an account by providing a valid email address. You are
              responsible for maintaining the security of your email.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">4. Purchases and Payments</h3>
            <p>
              The Founder Pack / Sunset Pass is a one-time purchase that grants access to cosmetic content. 
              Payments are processed via Stripe (card{stripePix && " and Pix for Brazil"}) {abacateEnabled && "or Abacate Pay"}. 
              You may purchase as a guest (the payment email becomes your account) or while logged in.
            </p>
            <p>
              <strong>7-Day Refund Policy:</strong> You may request a refund for purchases and tips within 7 days by contacting contato@playsunsetpark.com. 
              After 7 days, all sales are final, except as required by law (CDC art. 49).
            </p>
            <p>
              <strong>Tips:</strong> You may also leave an optional tip to support development. Tips are donations and do not grant any in-game benefits. The 7-day refund policy applies to tips.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">5. User Conduct</h3>
            <p>You agree not to:</p>
            <ul className="list-disc ml-6">
              <li>Use the Game for any illegal purpose</li>
              <li>Harass, threaten, or harm other players</li>
              <li>Attempt to hack, reverse engineer, or compromise the service</li>
              <li>Use bots or automated scripts</li>
            </ul>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">6. Intellectual Property</h3>
            <p>
              All Game content (graphics, code, levels, audio) is owned by CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA
              and protected by intellectual property laws.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">7. Limitation of Liability</h3>
            <p>
              The Game is provided &quot;as is&quot;. We do not guarantee that the service will be uninterrupted or
              error-free. We are not responsible for losses arising from the use of the Game.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">8. Modifications</h3>
            <p>
              We reserve the right to modify these terms at any time. Significant changes will be notified in the
              Game.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">9. Governing Law</h3>
            <p>These terms are governed by the laws of Brazil.</p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">10. Contact</h3>
            <p>
              For questions about these terms, contact: {process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com"}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
