import { Metadata } from "next";
import Link from "next/link";
import { isProviderEnabled } from "@/lib/payments";

export const metadata: Metadata = {
  title: "Termos de Uso / Terms of Use",
  description: "Termos de Uso do Sunset Park / Sunset Park Terms of Use",
};

export default function TermsPage() {
  const abacateEnabled = isProviderEnabled("abacatepay");
  const stripeEnabled = isProviderEnabled("stripe");
  
  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-100 to-orange-50 py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-8">
        <Link href="/" className="text-orange-600 hover:text-orange-700 mb-6 inline-block">
          ← Voltar / Back
        </Link>

        <h1 className="text-4xl font-bold text-orange-900 mb-8">Termos de Uso / Terms of Use</h1>

        {/* PT-BR */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold text-orange-800 mb-4">Termos de Uso (PT-BR)</h2>

          <div className="prose prose-orange max-w-none space-y-4 text-gray-700">
            <p className="text-sm text-gray-500">Última atualização: 5 de dezembro de 2026</p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">1. Aceitação dos Termos</h3>
            <p>
              Ao acessar e usar o Sunset Park (&quot;o Jogo&quot;), você concorda com estes Termos de Uso. Se você
              não concordar, não use o Jogo.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">2. Descrição do Serviço</h3>
            <p>
              Sunset Park é um jogo de plataforma cooperativo online para 2 a 8 jogadores. O jogo é gratuito para
              jogar, com opção de compra de itens cosméticos opcionais através do &quot;Sunset Pass&quot;.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">3. Conta de Usuário</h3>
            <p>
              Para acessar recursos premium, você pode criar uma conta fornecendo um endereço de email válido. Você é
              responsável por manter a segurança do seu email.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">4. Compras e Pagamentos</h3>
            <p>
              O Sunset Pass é uma compra única {abacateEnabled ? "de R$ 9,90" : stripeEnabled ? "de US$ 4,99" : ""} que concede acesso a conteúdo cosmético. Pagamentos são
              processados {abacateEnabled ? "via Abacate Pay" : stripeEnabled ? "via Stripe" : "via processadores de pagamento terceirizados"}. Todas as vendas são finais, exceto conforme exigido por lei.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">5. Conduta do Usuário</h3>
            <p>Você concorda em não:</p>
            <ul className="list-disc ml-6">
              <li>Usar o Jogo para qualquer propósito ilegal</li>
              <li>Assediar, ameaçar ou prejudicar outros jogadores</li>
              <li>Tentar hackear, fazer engenharia reversa ou comprometer o serviço</li>
              <li>Usar bots ou scripts automatizados</li>
            </ul>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">6. Propriedade Intelectual</h3>
            <p>
              Todo o conteúdo do Jogo (gráficos, código, níveis, áudio) é propriedade da CODEVERSE SERVICOS DE
              TECNOLOGIA ME LTDA e protegido por leis de propriedade intelectual.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">7. Limitação de Responsabilidade</h3>
            <p>
              O Jogo é fornecido &quot;como está&quot;. Não garantimos que o serviço será ininterrupto ou livre de
              erros. Não nos responsabilizamos por perdas decorrentes do uso do Jogo.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">8. Modificações</h3>
            <p>
              Reservamos o direito de modificar estes termos a qualquer momento. Mudanças significativas serão
              notificadas no Jogo.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">9. Lei Aplicável</h3>
            <p>Estes termos são regidos pelas leis do Brasil.</p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">10. Contato</h3>
            <p>
              Para questões sobre estes termos, entre em contato: {process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com"}
            </p>
          </div>
        </section>

        <hr className="my-12 border-orange-200" />

        {/* EN */}
        <section>
          <h2 className="text-2xl font-bold text-orange-800 mb-4">Terms of Use (EN)</h2>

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
              The Sunset Pass is a one-time purchase {abacateEnabled ? "of R$ 9.90" : stripeEnabled ? "of US$ 4.99" : ""} that grants access to cosmetic content. Payments are
              processed {abacateEnabled ? "via Abacate Pay" : stripeEnabled ? "via Stripe" : "via third-party payment processors"}. All sales are final, except as required by law.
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
