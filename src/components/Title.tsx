"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { loadNick, markAutoJoin, saveNick } from "@/client/nick";
import { VIEW_H, VIEW_W } from "@/game/engine/constants";
import { drawBackground } from "@/game/render";
import { CODE_RE, cleanNick } from "@/net/protocol";
import { usePlayer } from "@/hooks/usePlayer";
import { detectClientLocale, t, type Locale } from "@/lib/i18n";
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
      <main className="relative flex min-h-screen flex-col items-center justify-start gap-5 overflow-hidden bg-dusk px-4 pb-8 pt-10 text-sand sm:justify-center sm:gap-8 sm:p-6 sm:pt-6">
        <canvas
          ref={bgRef}
          width={VIEW_W * BG_SCALE}
          height={VIEW_H * BG_SCALE}
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover opacity-70 [image-rendering:pixelated]"
        />
        <div className="relative text-center drop-shadow-[0_3px_0_#1d1118]">
          <h1 className="font-western text-6xl text-gold sm:text-8xl">Sunset Park</h1>
          <p data-testid="home-subhead" className="mt-2 text-base text-sand sm:text-lg">
            {t("title.subtitle", locale)}
          </p>
          <p className="mt-1 hidden text-sm text-dust sm:block">{t("title.tagline", locale)}</p>
        </div>

        <form
          className="relative grid w-full max-w-sm gap-3 rounded-lg bg-dusk/85 p-4 sm:gap-4 sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) go("NEW");
          }}
        >
          <label className="grid gap-1 text-sm">
            {t("title.nickname", locale)}
            <input
              data-testid="nickname-input"
              aria-label="Nickname"
              value={nick}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={16}
              className="rounded border-2 border-plank-edge bg-plank px-3 py-2 text-base text-sand"
            />
          </label>
          <button
            type="submit"
            data-testid="create-room"
            disabled={!valid}
            className="rounded bg-gold px-4 py-3 font-western text-2xl text-dusk disabled:opacity-40 sm:text-3xl"
          >
            {t("title.createRoom", locale)}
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
              {t("title.joinRoom", locale)}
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
              {t("title.join", locale)}
            </button>
          </div>

          <div className="border-t border-plank-edge pt-3 mt-1 space-y-2">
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
                {t("title.signIn", locale)}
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
                ⭐ {t("title.sunsetPass", locale)}
              </Link>
            )}
          </div>
        </form>

        {/* Solo becomes secondary CTA */}
        <Link
          href="/solo"
          data-testid="warm-up-solo"
          className="relative rounded-lg border border-plank-edge/60 bg-dusk/60 px-5 py-2 text-center hover:bg-dusk/80 transition-colors"
        >
          <div className="font-western text-lg text-sand/90">{t("title.warmUpSolo", locale)}</div>
          <div className="text-xs text-dust">{t("title.warmUpSoloHint", locale)}</div>
        </Link>

        {/* Founder Pack below the room form */}
        <div className="relative w-full max-w-sm">
          <FounderPackBanner />
        </div>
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
