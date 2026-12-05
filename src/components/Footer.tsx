"use client";

import Link from "next/link";

export default function Footer() {
  return (
    <footer className="relative z-10 bg-dusk/90 text-sand py-8 px-4 border-t border-plank-edge">
      <div className="max-w-6xl mx-auto">
        <div className="grid md:grid-cols-3 gap-8">
          {/* Company info */}
          <div>
            <h3 className="font-western text-gold text-lg mb-3">Sunset Park</h3>
            <p className="text-sm text-sand/80">
              Jogo cooperativo online para 2 a 8 jogadores.
              <br />
              Online co-op game for 2 to 8 players.
            </p>
          </div>

          {/* Legal links */}
          <div>
            <h3 className="font-semibold text-gold mb-3">Legal</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/terms" className="hover:text-gold transition-colors">
                  Termos de Uso / Terms of Use
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-gold transition-colors">
                  Política de Privacidade / Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-gold transition-colors">
                  Contato / Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Company details (required by Abacate Pay) */}
          <div>
            <h3 className="font-semibold text-gold mb-3">Empresa / Company</h3>
            <p className="text-sm text-sand/80">
              <strong>CODEVERSE SERVICOS DE TECNOLOGIA ME LTDA</strong>
              <br />
              CNPJ: 59.161.274/0001-05
              <br />
              <br />
              <a
                href={`mailto:${process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com"}`}
                className="hover:text-gold transition-colors"
              >
                {process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "contato@playsunsetpark.com"}
              </a>
            </p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-plank-edge/30 text-center text-sm text-sand/60">
          <p>&copy; {new Date().getFullYear()} CODEVERSE. An original game inspired by co-op puzzle platformers.</p>
        </div>
      </div>
    </footer>
  );
}
