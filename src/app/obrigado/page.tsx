import Link from "next/link";

export const metadata = {
  title: "Thank You - Sunset Park",
  description: "Your Founder Pack is active",
};

export default function ObrigadoPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-dusk p-4">
      <div className="max-w-md space-y-6 text-center">
        <h1 className="font-western text-4xl text-gold">Thank You!</h1>
        
        <div className="space-y-4 text-sand">
          <p className="text-xl">Your Founder Pack is active</p>
          <p className="text-dust">
            We sent an access link to your email. 
            Check your inbox to start playing with your new cosmetics!
          </p>
        </div>

        <div className="pt-4">
          <Link href="/" className="inline-block rounded bg-gold px-8 py-3 font-western text-lg text-dusk hover:bg-gold/90">
            Start Playing
          </Link>
        </div>
      </div>
    </main>
  );
}
