"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { loadNick, markAutoJoin, saveNick } from "@/client/nick";
import { VIEW_H, VIEW_W } from "@/game/engine/constants";
import { drawBackground } from "@/game/render";
import { CODE_RE, cleanNick } from "@/net/protocol";
import { usePlayer } from "@/hooks/usePlayer";
import { detectClientLocale, type Locale } from "@/lib/i18n";
import AuthModal from "./AuthModal";
import SunsetPassModal from "./SunsetPassModal";
import CosmeticsPicker from "./CosmeticsPicker";
import PrivateRoomModal from "./PrivateRoomModal";
import { trackClientEvent } from "@/lib/trackClientEvent";
import type { CosmeticType } from "@/game/cosmetics";
import FounderPackBanner from "./FounderPackBanner";

const BG_SCALE = 4;
/** Browser storage doesn't notify changes in this tab: only reading matters. */
const noSubscribe = () => () => {};

/** Title screen: nickname + create room or enter with code. */
export default function Title() {
  const router = useRouter();
  const saved = useSyncExternalStore(noSubscribe, loadNick, () => "");
  const [typed, setTyped] = useState<string | null>(null);
  const nick = typed ?? saved;
  const [code, setCode] = useState("");
  const bgRef = useRef<HTMLCanvasElement>(null);
  const locale = useSyncExternalStore(
    () => () => {},
    detectClientLocale,
    () => "en" as Locale
  );
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showPassModal, setShowPassModal] = useState(false);
  const [showCosmetics, setShowCosmetics] = useState(false);
  const [showPrivateRoomModal, setShowPrivateRoomModal] = useState(false);
  const player = usePlayer();

  const handleEquipCosmetic = async (type: CosmeticType, cosmeticId: string | null) => {
    const payload: Record<string, string | boolean | null> = { badge: player.equipped.badge };
    if (type === "hat") payload.hat = cosmeticId;
    if (type === "trail") payload.trail = cosmeticId;

    const response = await fetch("/api/player/equip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      player.refresh();
    }
  };

  useEffect(() => {
    const ctx = bgRef.current?.getContext("2d");
    let raf = 0;
    const loop = (now: number) => {
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.setTransform(BG_SCALE, 0, 0, BG_SCALE, 0, 0);
        drawBackground(ctx, now / 40, true);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const valid = cleanNick(nick) !== null;
  const go = (target: string, customName?: string) => {
    saveNick(nick);
    markAutoJoin(target);
    // Store custom name temporarily for the join message
    if (customName) {
      sessionStorage.setItem("pendingCustomName", customName);
    }
    router.push(`/room/${target}`);
  };

  return (
    <>
      <main className="relative flex min-h-screen flex-col items-center justify-center gap-8 overflow-hidden bg-dusk p-6 text-sand">
        <canvas
          ref={bgRef}
          width={VIEW_W * BG_SCALE}
          height={VIEW_H * BG_SCALE}
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover opacity-70 [image-rendering:pixelated]"
        />
        <div className="relative text-center drop-shadow-[0_3px_0_#1d1118]">
          <h1 className="font-western text-7xl text-gold sm:text-8xl">Sunset Park</h1>
          <p className="mt-2 text-sand">Grab the key, open the door and walk in together.</p>
        </div>
        
        {/* Solo play CTA */}
        <Link
          href="/solo"
          className="relative rounded-lg bg-gold/20 border-2 border-gold px-6 py-3 text-center hover:bg-gold/30 transition-colors"
        >
          <div className="font-western text-2xl text-gold">▶ Play solo</div>
          <div className="text-sm text-sand/80">Try it alone first—no account needed</div>
        </Link>

        {/* Founder Pack promo banner */}
        <FounderPackBanner />

        <div className="relative text-center text-sm text-dust">
          <span>or</span>
        </div>

        <form
          className="relative grid w-full max-w-sm gap-4 rounded-lg bg-dusk/85 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) go("NEW");
          }}
        >
          <label className="grid gap-1 text-sm">
            Nickname
            <input
              data-testid="nickname-input"
              value={nick}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={16}
              className="rounded border-2 border-plank-edge bg-plank px-3 py-2 text-base text-sand"
            />
          </label>
          <button
            type="submit"
            disabled={!valid}
            className="rounded bg-gold px-4 py-2 font-western text-xl text-dusk disabled:opacity-40"
          >
            Create room
          </button>
          {player.hasSunsetPass && (
            <button
              type="button"
              disabled={!valid}
              onClick={() => setShowPrivateRoomModal(true)}
              className="rounded border-2 border-gold px-4 py-2 font-western text-lg text-gold disabled:opacity-40 hover:bg-gold/10 transition-colors"
            >
              ⭐ Create Room (custom name)
            </button>
          )}
          <div className="flex items-end gap-2">
            <label className="grid flex-1 gap-1 text-sm">
              Room code
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={4}
                className="rounded border-2 border-plank-edge bg-plank px-3 py-2 font-mono text-base uppercase tracking-widest text-sand"
              />
            </label>
            <button
              type="button"
              disabled={!valid || !CODE_RE.test(code)}
              onClick={() => go(code)}
              className="rounded border-2 border-gold px-4 py-2 font-western text-lg text-gold disabled:opacity-40"
            >
              Join
            </button>
          </div>

          <div className="border-t border-plank-edge pt-4 mt-2 space-y-2">
            {player.authenticated ? (
              <>
                <div className="text-center text-sm text-sand/80">
                  <p>✓ {player.player?.email}</p>
                  {player.hasSunsetPass && <p className="text-gold">⭐ Sunset Pass</p>}
                </div>
                {player.cosmetics.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCosmetics(!showCosmetics)}
                    className="w-full rounded border-2 border-gold px-4 py-2 text-gold hover:bg-gold/10 transition-colors"
                  >
                    {showCosmetics ? "✕" : "🎨"} Cosmetics
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="w-full rounded border-2 border-gold px-4 py-2 text-gold hover:bg-gold/10 transition-colors"
              >
                Sign in with email
              </button>
            )}

            {process.env.NEXT_PUBLIC_PAYMENTS_ENABLED !== "false" && (
              <Link
                href="/apoie"
                onClick={() => {
                  trackClientEvent("pass_clicked", { placement: "home_button" });
                }}
                className="w-full rounded bg-gold/20 border-2 border-gold px-4 py-2 font-western text-gold hover:bg-gold/30 transition-colors text-center block"
              >
                ⭐ Sunset Pass
              </Link>
            )}
          </div>
        </form>
      </main>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} locale={locale} />

      <SunsetPassModal
        isOpen={showPassModal}
        onClose={() => setShowPassModal(false)}
        locale={locale}
        isAuthenticated={player.authenticated}
        hasSunsetPass={player.hasSunsetPass}
        onSignInClick={() => {
          setShowPassModal(false);
          setShowAuthModal(true);
        }}
      />

      {showCosmetics && player.authenticated && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setShowCosmetics(false)}>
          <div onClick={(e) => e.stopPropagation()} className="max-w-2xl w-full">
            <CosmeticsPicker
              ownedCosmetics={player.cosmetics}
              equipped={{ hat: player.equipped.hat, trail: player.equipped.trail }}
              onEquip={handleEquipCosmetic}
            />
          </div>
        </div>
      )}

      {showPrivateRoomModal && (
        <PrivateRoomModal
          onClose={() => setShowPrivateRoomModal(false)}
          onCreate={(customName) => {
            setShowPrivateRoomModal(false);
            go("NEW", customName);
          }}
        />
      )}
    </>
  );
}
