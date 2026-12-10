import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Sunset Park Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-100 to-orange-50 py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-8">
        <Link href="/" className="text-orange-600 hover:text-orange-700 mb-6 inline-block">
          ← Back
        </Link>

        <h1 className="text-4xl font-bold text-orange-900 mb-8">Privacy Policy</h1>

        <section>

          <div className="prose prose-orange max-w-none space-y-4 text-gray-700">
            <p className="text-sm text-gray-500">Last updated: December 5, 2026</p>

            <p>
              CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA (CNPJ 59.161.274/0001-05) (&quot;we&quot;, &quot;our&quot;)
              operates the Sunset Park game. This Privacy Policy describes how we collect, use, and protect your
              personal information, in compliance with Brazil&apos;s General Data Protection Law (LGPD - Law
              13.709/2018).
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">1. Data Collected</h3>
            <p>We collect the following information:</p>
            <ul className="list-disc ml-6">
              <li>
                <strong>Email:</strong> For passwordless authentication, magic link delivery, and purchase fulfillment (the payment email is stored to deliver your purchase)
              </li>
              <li>
                <strong>Game data:</strong> Chosen nickname, best times, rooms accessed (stored locally in your
                browser)
              </li>
              <li>
                <strong>Payment data:</strong> Processed by Stripe or Abacate Pay (we do not store card or Pix data)
              </li>
              <li>
                <strong>Technical logs:</strong> IP address, browser, access times (for security and service operation)
              </li>
            </ul>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">2. Purpose of Data Use</h3>
            <p>We use your data to:</p>
            <ul className="list-disc ml-6">
              <li>Authenticate your account via magic link</li>
              <li>Process Sunset Pass purchases</li>
              <li>Enable premium features (cosmetics, private rooms)</li>
              <li>Maintain and improve the service</li>
              <li>Communicate important changes to the game</li>
            </ul>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">3. Data Sharing</h3>
            <p>We do not sell your data. We only share with:</p>
            <ul className="list-disc ml-6">
              <li>
                <strong>Stripe:</strong> Payment processor for card and Pix (Brazil) transactions (see their privacy policy)
              </li>
              <li>
                <strong>Abacate Pay:</strong> Alternative payment processor (see their privacy policy)
              </li>
              <li>
                <strong>Resend:</strong> Transactional email delivery (magic links and purchase confirmations)
              </li>
              <li>
                <strong>Railway:</strong> Infrastructure hosting (servers in the US)
              </li>
            </ul>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">4. Your Rights (LGPD)</h3>
            <p>You have the right to:</p>
            <ul className="list-disc ml-6">
              <li>Confirm whether we process your data</li>
              <li>Access your data</li>
              <li>Correct incomplete or incorrect data</li>
              <li>Request anonymization, blocking, or deletion</li>
              <li>Revoke consent</li>
              <li>Obtain information about sharing</li>
            </ul>
            <p>
              To exercise these rights, send an email to: {process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com"}
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">5. Cookies and Local Storage</h3>
            <p>
              We use essential cookies to maintain your authenticated session. Your nickname and game preferences are
              stored locally in the browser (localStorage). We do not use tracking or advertising cookies.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">6. Security</h3>
            <p>
              We implement technical and organizational security measures to protect your data against unauthorized
              access, loss, or leakage.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">7. Data Retention</h3>
            <p>We retain your data while your account is active or as necessary to comply with legal obligations.</p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">8. Minors</h3>
            <p>
              The service is intended for ages 13 and up. If you are under 18, please ask your parents&apos;
              permission before creating an account.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">9. Changes to this Policy</h3>
            <p>We may update this policy periodically. Significant changes will be notified in the game.</p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">10. Contact</h3>
            <p>
              <strong>Data Controller:</strong>
              <br />
              CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA
              <br />
              CNPJ: 59.161.274/0001-05
              <br />
              Email: {process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com"}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
