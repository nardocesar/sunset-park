import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contato / Contact",
  description: "Entre em contato com Sunset Park / Contact Sunset Park",
};

export default function ContactPage() {
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com";
  const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-100 to-orange-50 py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-8">
        <Link href="/" className="text-orange-600 hover:text-orange-700 mb-6 inline-block">
          ← Voltar / Back
        </Link>

        <h1 className="text-4xl font-bold text-orange-900 mb-8">Contato / Contact</h1>

        <div className="grid md:grid-cols-2 gap-8">
          {/* PT-BR */}
          <section>
            <h2 className="text-2xl font-bold text-orange-800 mb-4">Contato (PT-BR)</h2>

            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-orange-700 mb-2">Email</h3>
                <a href={`mailto:${supportEmail}`} className="text-orange-600 hover:text-orange-700 underline">
                  {supportEmail}
                </a>
                <p className="text-sm text-gray-600 mt-1">Respondemos em até 48 horas úteis</p>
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
                    Enviar mensagem
                  </a>
                  <p className="text-sm text-gray-600 mt-1">Suporte em português</p>
                </div>
              )}

              <div>
                <h3 className="text-lg font-semibold text-orange-700 mb-2">Dados da Empresa</h3>
                <p className="text-gray-700">
                  <strong>CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA</strong>
                  <br />
                  CNPJ: 59.161.274/0001-05
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-orange-700 mb-2">Assuntos Comuns</h3>
                <ul className="list-disc ml-6 text-gray-700 space-y-1">
                  <li>Problemas técnicos</li>
                  <li>Dúvidas sobre pagamentos</li>
                  <li>Solicitações de dados (LGPD)</li>
                  <li>Feedback e sugestões</li>
                  <li>Parcerias</li>
                </ul>
              </div>
            </div>
          </section>

          {/* EN */}
          <section>
            <h2 className="text-2xl font-bold text-orange-800 mb-4">Contact (EN)</h2>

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
                  <p className="text-sm text-gray-600 mt-1">Support in Portuguese and English</p>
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
        </div>

        <div className="mt-12 p-6 bg-orange-50 rounded-lg border border-orange-200">
          <h3 className="text-lg font-semibold text-orange-800 mb-2">
            Precisa de ajuda imediata? / Need immediate help?
          </h3>
          <p className="text-gray-700">
            Consulte nossa <Link href="/terms" className="text-orange-600 hover:text-orange-700 underline">página de Termos de Uso</Link> e{" "}
            <Link href="/privacy" className="text-orange-600 hover:text-orange-700 underline">Política de Privacidade</Link> para informações sobre como usamos seus dados.
          </p>
        </div>
      </div>
    </div>
  );
}
