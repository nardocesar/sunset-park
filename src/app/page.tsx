import Title from "@/components/Title";
import Footer from "@/components/Footer";
import StructuredData from "@/components/StructuredData";
import { isProviderEnabled, PRICING } from "@/lib/payments";

export default function Home() {
  const abacateEnabled = isProviderEnabled("abacatepay");
  const stripeEnabled = isProviderEnabled("stripe");
  const stripePix = process.env.STRIPE_PIX_BR === "1";
  
  // Format founder prices
  const priceUSD = `US$ ${(PRICING.founder.USD / 100).toFixed(2)}`;
  const priceBRL = `R$ ${(PRICING.founder.BRL / 100).toFixed(2).replace('.', ',')}`;
  
  return (
    <>
      <StructuredData />
      <div className="flex-1">
        <Title />

        {/* SEO-friendly landing content */}
        <section className="bg-dusk text-sand py-16 px-4">
          <div className="max-w-4xl mx-auto space-y-6">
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

            <h3 className="text-2xl font-western text-gold">Free with optional Founder Pack</h3>
            <p>
              All 65 levels are free forever. The optional Founder Pack {stripePix && stripeEnabled ? `(${priceBRL} via Pix or ${priceUSD} by card)` : abacateEnabled ? `(${priceBRL} via Pix, Brazil only)` : stripeEnabled ? `(${priceUSD} by card)` : ""} adds exclusive hats, extra
              colors, supporter badge, and private rooms with custom names.
            </p>
          </div>
        </section>
      </div>

      <Footer />
    </>
  );
}
