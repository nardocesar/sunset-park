import Title from "@/components/Title";
import Footer from "@/components/Footer";
import StructuredData from "@/components/StructuredData";
import { isProviderEnabled } from "@/lib/payments";

export default function Home() {
  const abacateEnabled = isProviderEnabled("abacatepay");
  const stripeEnabled = isProviderEnabled("stripe");
  
  return (
    <>
      <StructuredData />
      <div className="flex-1">
        <Title />

        {/* SEO-friendly landing content (hidden below the fold) */}
        <section className="bg-dusk text-sand py-16 px-4">
          <div className="max-w-4xl mx-auto space-y-12">
            {/* PT-BR */}
            <div className="space-y-6">
              <h2 className="text-3xl font-western text-gold">Um jogo cooperativo que você joga com amigos</h2>
              <p className="text-lg">
                Sunset Park é um jogo de plataforma cooperativo online gratuito. Convide de 1 a 7 amigos, compartilhe
                o código da sala e joguem juntos direto do navegador. Cada fase é um puzzle que só pode ser resolvido
                em equipe: um jogador sobe nos ombros do outro, todos empurram a mesma caixa, a corda que amarra o
                grupo arrasta quem fica para trás. Se alguém morre, todos recomeçam.
              </p>

              <h3 className="text-2xl font-western text-gold">65 fases em 16 mundos</h3>
              <p>
                Cada mundo introduz uma nova mecânica: empilhar, corda, contagem regressiva, chão que cai, trilhos,
                vento, trampolins, gravidade invertida, portais, cores, apagão e escala. As fases 3 e 4 de cada mundo
                são as difíceis: encadeiam vários trechos e misturam a mecânica com as anteriores.
              </p>

              <h3 className="text-2xl font-western text-gold">Como jogar</h3>
              <ul className="list-disc ml-6 space-y-2">
                <li>
                  <strong>Controles:</strong> Setas ou WASD para mover, ↑/W para pular, ↓/S para ação (virar
                  gravidade, etc.)
                </li>
                <li>
                  <strong>Criar sala:</strong> Escolha um apelido e clique em &quot;Criar sala&quot;
                </li>
                <li>
                  <strong>Convidar amigos:</strong> Compartilhe o código da sala ou o link
                </li>
                <li>
                  <strong>Jogar:</strong> O anfitrião escolhe a fase e começa para todos
                </li>
                <li>
                  <strong>Netcode com rollback:</strong> Seu personagem reage na hora, mesmo com amigos em outro país
                </li>
              </ul>

              <h3 className="text-2xl font-western text-gold">Gratuito com Sunset Pass opcional</h3>
              <p>
                Todas as 65 fases são gratuitas para sempre. O Sunset Pass opcional {abacateEnabled ? "(R$ 9,90 via Pix)" : stripeEnabled ? "(US$ 4,99 com cartão)" : ""} adiciona
                chapéus exclusivos, cores extras, distintivo de apoiador e salas privadas com nome personalizado.
              </p>
            </div>

            <hr className="border-plank-edge" />

            {/* EN */}
            <div className="space-y-6">
              <h2 className="text-3xl font-western text-gold">A co-op game you play with friends</h2>
              <p className="text-lg">
                Sunset Park is a free online co-op puzzle platformer. Invite 1 to 7 friends, share the room code, and
                play together straight from your browser. Every level is a puzzle that can only be solved as a team:
                one player climbs on another&apos;s shoulders, everyone pushes the same crate, the rope tying the
                group together drags whoever falls behind. If one dies, everyone restarts.
              </p>

              <h3 className="text-2xl font-western text-gold">65 levels across 16 worlds</h3>
              <p>
                Each world introduces a new mechanic: stacking, rope, countdown, falling floors, rails, wind, springs,
                flipped gravity, portals, colors, blackout, and scale. Levels 3 and 4 of each world are the hard ones:
                they chain multiple sections and mix the world&apos;s mechanic with earlier ones.
              </p>

              <h3 className="text-2xl font-western text-gold">How to play</h3>
              <ul className="list-disc ml-6 space-y-2">
                <li>
                  <strong>Controls:</strong> Arrow keys or WASD to move, ↑/W to jump, ↓/S for action (flip gravity,
                  etc.)
                </li>
                <li>
                  <strong>Create room:</strong> Pick a nickname and click &quot;Create room&quot;
                </li>
                <li>
                  <strong>Invite friends:</strong> Share the room code or link
                </li>
                <li>
                  <strong>Play:</strong> The host picks a level and starts for everyone
                </li>
                <li>
                  <strong>Rollback netcode:</strong> Your character reacts instantly, even with friends in another
                  country
                </li>
              </ul>

              <h3 className="text-2xl font-western text-gold">Free with optional Sunset Pass</h3>
              <p>
                All 65 levels are free forever. The optional Sunset Pass {abacateEnabled ? "(R$ 9.90 via Pix)" : stripeEnabled ? "(US$ 4.99 with card)" : ""} adds exclusive hats, extra
                colors, supporter badge, and private rooms with custom names.
              </p>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </>
  );
}
