import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de Privacidade / Privacy Policy",
  description: "Política de Privacidade do Sunset Park / Sunset Park Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-100 to-orange-50 py-12 px-4">
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-8">
        <Link href="/" className="text-orange-600 hover:text-orange-700 mb-6 inline-block">
          ← Voltar / Back
        </Link>

        <h1 className="text-4xl font-bold text-orange-900 mb-8">Política de Privacidade / Privacy Policy</h1>

        {/* PT-BR */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold text-orange-800 mb-4">Política de Privacidade (PT-BR)</h2>

          <div className="prose prose-orange max-w-none space-y-4 text-gray-700">
            <p className="text-sm text-gray-500">Última atualização: 5 de dezembro de 2026</p>

            <p>
              A CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA (CNPJ 59.161.274/0001-05) (&quot;nós&quot;,
              &quot;nosso&quot;) opera o jogo Sunset Park. Esta Política de Privacidade descreve como coletamos,
              usamos e protegemos suas informações pessoais, em conformidade com a Lei Geral de Proteção de Dados
              (LGPD - Lei 13.709/2018).
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">1. Dados Coletados</h3>
            <p>Coletamos as seguintes informações:</p>
            <ul className="list-disc ml-6">
              <li>
                <strong>Email:</strong> Para autenticação sem senha e envio de links de acesso
              </li>
              <li>
                <strong>Dados de jogo:</strong> Apelido escolhido, recordes de tempo, salas acessadas (armazenados
                localmente no seu navegador)
              </li>
              <li>
                <strong>Dados de pagamento:</strong> Processados pela Abacate Pay (não armazenamos dados de cartão ou
                Pix)
              </li>
              <li>
                <strong>Logs técnicos:</strong> Endereço IP, navegador, horários de acesso (para segurança e operação
                do serviço)
              </li>
            </ul>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">2. Finalidade do Uso dos Dados</h3>
            <p>Usamos seus dados para:</p>
            <ul className="list-disc ml-6">
              <li>Autenticar sua conta via magic link</li>
              <li>Processar compras do Sunset Pass</li>
              <li>Habilitar recursos premium (cosméticos, salas privadas)</li>
              <li>Manter e melhorar o serviço</li>
              <li>Comunicar mudanças importantes no jogo</li>
            </ul>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">3. Compartilhamento de Dados</h3>
            <p>Não vendemos seus dados. Compartilhamos apenas com:</p>
            <ul className="list-disc ml-6">
              <li>
                <strong>Abacate Pay:</strong> Processador de pagamentos (consulte a política de privacidade deles)
              </li>
              <li>
                <strong>Resend:</strong> Envio de emails transacionais (magic links)
              </li>
              <li>
                <strong>Railway:</strong> Hospedagem da infraestrutura (servidores nos EUA)
              </li>
            </ul>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">4. Seus Direitos (LGPD)</h3>
            <p>Você tem direito a:</p>
            <ul className="list-disc ml-6">
              <li>Confirmar se tratamos seus dados</li>
              <li>Acessar seus dados</li>
              <li>Corrigir dados incompletos ou incorretos</li>
              <li>Solicitar anonimização, bloqueio ou eliminação</li>
              <li>Revogar consentimento</li>
              <li>Obter informações sobre compartilhamento</li>
            </ul>
            <p>
              Para exercer esses direitos, envie um email para:{" "}
              {process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com"}
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">5. Cookies e Armazenamento Local</h3>
            <p>
              Usamos cookies essenciais para manter sua sessão autenticada. Seu apelido e preferências de jogo são
              armazenados localmente no navegador (localStorage). Não usamos cookies de rastreamento ou publicidade.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">6. Segurança</h3>
            <p>
              Implementamos medidas de segurança técnicas e organizacionais para proteger seus dados contra acesso não
              autorizado, perda ou vazamento.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">7. Retenção de Dados</h3>
            <p>
              Mantemos seus dados enquanto sua conta estiver ativa ou conforme necessário para cumprir obrigações
              legais.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">8. Menores de Idade</h3>
            <p>
              O serviço é destinado a maiores de 13 anos. Se você tiver menos de 18 anos, peça permissão aos seus pais
              antes de criar uma conta.
            </p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">9. Alterações nesta Política</h3>
            <p>Podemos atualizar esta política periodicamente. Mudanças significativas serão notificadas no jogo.</p>

            <h3 className="text-xl font-semibold text-orange-800 mt-6">10. Contato</h3>
            <p>
              <strong>Controlador de Dados:</strong>
              <br />
              CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA
              <br />
              CNPJ: 59.161.274/0001-05
              <br />
              Email: {process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com"}
            </p>
          </div>
        </section>

        <hr className="my-12 border-orange-200" />

        {/* EN */}
        <section>
          <h2 className="text-2xl font-bold text-orange-800 mb-4">Privacy Policy (EN)</h2>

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
                <strong>Email:</strong> For passwordless authentication and magic link delivery
              </li>
              <li>
                <strong>Game data:</strong> Chosen nickname, best times, rooms accessed (stored locally in your
                browser)
              </li>
              <li>
                <strong>Payment data:</strong> Processed by Abacate Pay (we do not store card or Pix data)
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
                <strong>Abacate Pay:</strong> Payment processor (see their privacy policy)
              </li>
              <li>
                <strong>Resend:</strong> Transactional email delivery (magic links)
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
