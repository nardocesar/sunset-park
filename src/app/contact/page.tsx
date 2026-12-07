import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Sunset Park",
};

export default function ContactPage() {
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com";
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-100 to-orange-50 py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-8">
        <Link href="/" className="text-orange-600 hover:text-orange-700 mb-6 inline-block">
          ← Back
        </Link>

        <h1 className="text-4xl font-bold text-orange-900 mb-8">Contact</h1>

        <div className="max-w-2xl">
          <section>

            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-orange-700 mb-2">Email</h3>
                <a href={`mailto:${supportEmail}`} className="text-orange-600 hover:text-orange-700 underline">
                  {supportEmail}
                </a>
                <p className="text-sm text-gray-600 mt-1">We respond within 48 business hours</p>
              </div>

              {whatsappNumber && (
                <div>
                  <h3 className="text-lg font-semibold text-orange-700 mb-2">WhatsApp</h3>
                  <a
                    href={`https://wa.me/${whatsappNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-orange-600 hover:text-orange-700 underline"
                  >
                  Send message
                </a>
                <p className="text-sm text-gray-600 mt-1">Support available</p>
              </div>
              )}

              <div>
                <h3 className="text-lg font-semibold text-orange-700 mb-2">Company Information</h3>
                <p className="text-gray-700">
                  <strong>CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA</strong>
                  <br />
                  CNPJ: 59.161.274/0001-05
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-orange-700 mb-2">Common Topics</h3>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Technical issues</li>
                  <li>Payment questions</li>
                  <li>Data requests (LGPD)</li>
                  <li>Feedback and suggestions</li>
                  <li>Partnerships</li>
                </ul>
              </div>
            </div>
          </section>

          <div className="mt-12 p-6 bg-orange-50 rounded-lg border border-orange-200">
            <h3 className="text-lg font-semibold text-orange-800 mb-2">
              Need immediate help?
            </h3>
            <p className="text-gray-700">
              Check our <Link href="/terms" className="text-orange-600 hover:text-orange-700 underline">Terms of Use</Link> and{" "}
              <Link href="/privacy" className="text-orange-600 hover:text-orange-700 underline">Privacy Policy</Link> for information on how we use your data.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
