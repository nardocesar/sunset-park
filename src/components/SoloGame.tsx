"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { sharedAudio } from "@/game/audio";
import { VIEW_H, VIEW_W } from "@/game/engine/constants";
import { parseLevel } from "@/game/engine/level";
import { createWorld, resetWorld, step, type World } from "@/game/engine/world";
import { combineInput, createKeyboard, readSoloInput } from "@/game/input";
import { SOLO } from "@/game/levels";
import { PLAYER_COLORS, render, type PlayerCosmetics } from "@/game/render";
import { STEP_MS } from "@/net/clock";
import { trackClientEvent } from "@/lib/trackClientEvent";
import { detectClientLocale, t, type Locale } from "@/lib/i18n";
import { loadNick, markAutoJoin } from "@/client/nick";
import Link from "next/link";

const SCALE = 3;

const formatTime = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

/**
 * Draw a subtle directional indicator pointing to the key (before collected) or door (after collected).
 * Only shows when the target is off-screen.
 */
function drawDirectionalIndicator(ctx: CanvasRenderingContext2D, world: World) {
  const player = world.players[0];
  if (!player || player.cleared) return;

  // Determine target: door if key is held or used, otherwise key
  const target = world.key.holder !== null || world.key.used
    ? { x: world.level.door.x + 8, y: world.level.door.y + 8 } // Center of door
    : { x: world.key.x + 4, y: world.key.y + 4 }; // Center of key

  const cam = Math.round(world.cameraX);
  const targetScreenX = target.x - cam;
  const targetScreenY = VIEW_H - world.level.height + target.y;

  // Check if target is on screen (with margin)
  const margin = 16;
  if (
    targetScreenX >= margin &&
    targetScreenX <= VIEW_W - margin &&
    targetScreenY >= margin &&
    targetScreenY <= VIEW_H - margin
  ) {
    return; // Target is visible, don't show indicator
  }

  // Calculate direction from player to target
  const playerScreenX = player.x + player.w / 2 - cam;
  const playerScreenY = VIEW_H - world.level.height + player.y + player.h / 2;

  const dx = target.x - (player.x + player.w / 2);
  const dy = target.y - (player.y + player.h / 2);
  const angle = Math.atan2(dy, dx);

  // Position indicator near screen edge
  const edgeMargin = 12;
  let indicatorX = playerScreenX;
  let indicatorY = playerScreenY;

  // Clamp to screen edges with margin
  if (targetScreenX < margin) {
    indicatorX = edgeMargin;
    indicatorY = Math.max(edgeMargin, Math.min(VIEW_H - edgeMargin, playerScreenY));
  } else if (targetScreenX > VIEW_W - margin) {
    indicatorX = VIEW_W - edgeMargin;
    indicatorY = Math.max(edgeMargin, Math.min(VIEW_H - edgeMargin, playerScreenY));
  } else if (targetScreenY < margin) {
    indicatorY = edgeMargin;
    indicatorX = Math.max(edgeMargin, Math.min(VIEW_W - edgeMargin, playerScreenX));
  } else if (targetScreenY > VIEW_H - margin) {
    indicatorY = VIEW_H - edgeMargin;
    indicatorX = Math.max(edgeMargin, Math.min(VIEW_W - edgeMargin, playerScreenX));
  }

  // Draw subtle pulsing arrow
  ctx.save();
  ctx.translate(indicatorX, indicatorY);
  ctx.rotate(angle);

  // Pulse effect based on frame
  const pulse = 0.8 + 0.2 * Math.sin(world.frame * 0.1);
  ctx.globalAlpha = 0.7 * pulse;

  // Pixel-art style arrow (simple triangle)
  const pointingToDoor = world.key.holder !== null || world.key.used;
  ctx.fillStyle = pointingToDoor ? "#D4A574" : "#F4D03F"; // Gold-ish colors
  ctx.strokeStyle = "#0E0A1E";
  ctx.lineWidth = 0.5;

  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-2, -3);
  ctx.lineTo(-2, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

declare global {
  interface Window {
    __sunsetPark?: { world: World };
  }
}

type Props = {
  onComplete?: () => void;
};

/** Solo game: runs entirely client-side, no network. */
function getLocale() {
  return detectClientLocale();
}

export default function SoloGame({ onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState({ elapsed: 0, resets: 0 });
  const [cleared, setCleared] = useState<{ timeMs: number } | null>(null);
  const [died, setDied] = useState(false);
  const [muted, setMuted] = useState(false);
  const [started, setStarted] = useState(false);
  const [showHints, setShowHints] = useState(true);
  const [showArrow, setShowArrow] = useState(true);
  const locale = useSyncExternalStore(() => () => {}, getLocale, () => "en" as Locale);
  const touch = useRef({ left: false, right: false, jump: false });
  const trackedEvents = useRef({ opened: false, startClicked: false, started: false, completed: false });
  const manualRestart = useRef(false);
  const def = SOLO;
  const router = useRouter();

  // Track solo_opened when component mounts (once per page load)
  useEffect(() => {
    if (!trackedEvents.current.opened) {
      trackedEvents.current.opened = true;
      trackClientEvent("solo_opened");
    }
  }, []);

  // Hide hints after 5 seconds
  useEffect(() => {
    if (!started) return;
    const timer = setTimeout(() => setShowHints(false), 5000);
    return () => clearTimeout(timer);
  }, [started]);

  useEffect(() => {
    if (!started) return;

    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

    const level = parseLevel(def);
    const world = createWorld(level, 1); // Single player
    const keyboard = createKeyboard(window);
    const audio = sharedAudio();
    setMuted(audio.muted());
    let frame = 0;
    let hudAt = 0;
    let raf = 0;
    let hasTrackedStart = false;
    let hasCleared = false;

    const cosmetics: PlayerCosmetics[] = [{ hat: undefined, color: undefined, trail: false }];

    const onKey = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.code === "KeyR") {
        manualRestart.current = true;
        resetWorld(world);
        setDied(false);
      }
      if (e.code === "KeyM") {
        audio.setMuted(!audio.muted());
        setMuted(audio.muted());
      }
    };

    // Track deaths (resets not caused by manual restart)
    let lastResets = 0;

    window.addEventListener("keydown", onKey);

    const loop = (now: number) => {
      if (!document.hidden) {
        const input = readSoloInput(keyboard.down);
        const finalInput = combineInput(input, touch.current);
        step(world, [finalInput], true); // true = solo mode (adjusted gravity)
        frame++;

        // Track solo start once player gives input
        if (!hasTrackedStart && (finalInput.left || finalInput.right || finalInput.jump)) {
          if (!trackedEvents.current.started) {
            trackedEvents.current.started = true;
            trackClientEvent("solo_started");
          }
          hasTrackedStart = true;
        }

        // Hide arrow on first move
        if ((finalInput.left || finalInput.right) && showArrow) {
          setShowArrow(false);
        }

        for (const e of world.events) audio.play(e);
      }

      window.__sunsetPark = { world };
      render(ctx, world, [0], cosmetics);

      // Draw directional indicator for solo mode
      drawDirectionalIndicator(ctx, world);

      if (now - hudAt > 200) {
        hudAt = now;
        setHud({ elapsed: world.frame * STEP_MS, resets: world.resets });
        
        // Detect death (reset increased, but not from manual restart)
        if (world.resets > lastResets) {
          lastResets = world.resets;
          if (!manualRestart.current) {
            setDied(true);
          } else {
            manualRestart.current = false;
          }
        }
      }

      if (world.status === "cleared" && !hasCleared) {
        hasCleared = true;
        const timeMs = Math.round(world.frame * STEP_MS);
        setCleared({ timeMs });
        if (!trackedEvents.current.completed) {
          trackedEvents.current.completed = true;
          trackClientEvent("solo_completed", { timeMs });
        }
        onComplete?.();
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      keyboard.dispose();
      window.removeEventListener("keydown", onKey);
      delete window.__sunsetPark;
    };
  }, [def, started, onComplete]);

  const toggleMute = () => {
    const audio = sharedAudio();
    audio.setMuted(!audio.muted());
    setMuted(audio.muted());
  };

  const handlePlayWithFriend = (placement: "death" | "cleared" | "solo_header") => {
    trackClientEvent("coop_cta_clicked", { placement });
    markAutoJoin("NEW");
    router.push("/room/NEW");
  };

  if (!started) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-dusk p-4">
        <div className="flex w-full max-w-[960px] flex-col gap-6 items-center text-center">
          <div className="text-sand space-y-4">
            <h1 className="font-western text-5xl text-gold">Try it solo</h1>
            <p className="text-lg max-w-2xl">
              Grab the key, then reach the door!
            </p>
            <p className="text-sm text-dust" data-testid="solo-warmup">
              {t("game.soloWarmup", locale)}{" "}
              <button
                type="button"
                onClick={() => handlePlayWithFriend("solo_header")}
                className="text-gold underline hover:text-gold/80"
              >
                {t("game.playWithFriendLink", locale)}
              </button>
            </p>
          </div>

          {/* Controls section */}
          <div className="bg-plank/30 rounded-lg p-6 max-w-md border border-plank-edge/30">
            <h3 className="text-gold font-western text-xl mb-4">Controls</h3>
            <div className="space-y-3 text-sand/90 text-left">
              <div className="flex items-center gap-3">
                <span className="font-mono bg-plank px-3 py-1 rounded text-sm">←→</span>
                <span className="font-mono bg-plank px-3 py-1 rounded text-sm">A D</span>
                <span className="flex-1">Move left/right</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono bg-plank px-3 py-1 rounded text-sm">↑</span>
                <span className="font-mono bg-plank px-3 py-1 rounded text-sm">W</span>
                <span className="font-mono bg-plank px-3 py-1 rounded text-sm">Space</span>
                <span className="flex-1">Jump</span>
              </div>
              <div className="flex items-center gap-3 md:hidden">
                <span className="text-2xl">📱</span>
                <span className="flex-1">On-screen buttons appear when you start</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!trackedEvents.current.startClicked) {
                trackedEvents.current.startClicked = true;
                trackClientEvent("solo_start_clicked");
              }
              setStarted(true);
            }}
            className="rounded bg-gold px-8 py-3 font-western text-2xl text-dusk hover:bg-gold/90"
          >
            Start
          </button>
          <Link
            href="/"
            className="text-sm text-dust hover:text-sand underline"
          >
            ← Back to home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-dusk p-4">
      <div className="flex w-full max-w-[960px] flex-col gap-3">
        <div className="flex items-center justify-between text-sm text-sand">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-3">
              <span className="font-western text-base text-gold">{def.name}</span>
              <Link
                href="/apoie?src=solo_header"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClientEvent("pass_clicked", { placement: "solo_header" })}
                className="text-xs text-dust hover:text-sand underline"
              >
                {t("pass.support", locale)}
              </Link>
            </div>
            <p className="text-xs text-dust">
              {t("game.soloWarmup", locale)}{" "}
              <button
                type="button"
                onClick={() => handlePlayWithFriend("solo_header")}
                className="text-gold underline hover:text-gold/80"
              >
                {t("game.playWithFriendLink", locale)}
              </button>
            </p>
          </div>
          <span className="flex items-center gap-3">
            <span className="tabular-nums">
              {formatTime(hud.elapsed)} · deaths {hud.resets}
            </span>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Turn sound on" : "Turn sound off"}
              aria-pressed={muted}
              className="rounded border border-plank-edge bg-plank px-2 py-0.5 text-xs hover:bg-plank-edge"
            >
              {muted ? "🔇 sound" : "🔊 sound"}
            </button>
          </span>
        </div>

        <div className="relative">
          <canvas
            ref={canvasRef}
            width={VIEW_W * SCALE}
            height={VIEW_H * SCALE}
            className="block h-auto w-full rounded-lg border-4 border-plank-edge [image-rendering:pixelated]"
            data-testid="solo-canvas"
          />

          {/* Controls overlay - first 5 seconds */}
          {showHints && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-dusk/90 rounded-lg px-6 py-3 border-2 border-gold/50 pointer-events-none">
              <div className="flex items-center gap-6 text-sand">
                <div className="flex items-center gap-2">
                  <span className="font-mono bg-plank px-2 py-1 rounded text-sm">←→</span>
                  <span className="font-mono bg-plank px-2 py-1 rounded text-sm">AD</span>
                  <span className="text-sm">{t("game.move", locale)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono bg-plank px-2 py-1 rounded text-sm">↑</span>
                  <span className="font-mono bg-plank px-2 py-1 rounded text-sm">W</span>
                  <span className="font-mono bg-plank px-2 py-1 rounded text-sm">Space</span>
                  <span className="text-sm">{t("game.jump", locale)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Animated arrow pointing right until first move */}
          {showArrow && (
            <div data-testid="move-arrow" className="absolute bottom-1/3 left-1/4 pointer-events-none animate-bounce">
              <div className="text-6xl text-gold drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                →
              </div>
            </div>
          )}

          {/* Death screen card - non-blocking */}
          {died && !cleared && (
            <div className="absolute bottom-4 right-4 bg-dusk/95 rounded-lg border-2 border-gold p-6 max-w-sm shadow-lg">
              <p className="font-western text-2xl text-gold mb-2">{t("game.tryAgain", locale)}</p>
              <p className="text-dust text-sm mb-4">
                {t("game.deathMessage", locale)}
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handlePlayWithFriend("death")}
                  className="rounded bg-gold px-6 py-2 font-western text-lg text-dusk hover:bg-gold/90 transition-colors"
                >
                  {t("game.playWithFriend", locale)}
                </button>
                <button
                  type="button"
                  onClick={() => setDied(false)}
                  className="rounded border-2 border-sand/30 px-4 py-1 text-sm text-sand/70 hover:text-sand hover:border-sand/50"
                >
                  ✕ {t("game.close", locale)}
                </button>
              </div>
            </div>
          )}

          {cleared && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-lg bg-dusk/90 text-sand p-6">
              <p className="font-western text-4xl text-gold">{t("game.niceWork", locale)}</p>
              <p className="tabular-nums text-xl">{formatTime(cleared.timeMs)}</p>
              <div className="mt-4 space-y-3 text-center max-w-md">
                <p className="text-lg">
                  {t("game.realAdventure", locale)}
                </p>
                <p className="text-dust">
                  {t("game.coopPuzzles", locale)}
                </p>
                <div className="flex flex-col gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handlePlayWithFriend("cleared")}
                    className="rounded bg-gold px-8 py-3 font-western text-xl text-dusk hover:bg-gold/90 transition-colors"
                  >
                    {t("game.playWithFriend", locale)}
                  </button>
                  <Link
                    href="/apoie?src=solo_clear"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      trackClientEvent("pass_clicked", { placement: "solo_clear" });
                    }}
                    className="text-sm text-sand/70 hover:text-sand underline"
                  >
                    {t("pass.enjoying", locale)}
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="rounded border-2 border-gold px-6 py-2 font-western text-lg text-gold hover:bg-gold/10"
                  >
                    {t("game.tryAgain", locale)}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <ul className="flex flex-wrap gap-4 text-xs text-dust">
          <li className="flex items-center gap-1">
            <span
              className="inline-block h-3 w-3 rounded-sm"
              style={{ background: PLAYER_COLORS[0] }}
            />
            You
          </li>
          <li>← → ↑ or WASD · R restart · M sound</li>
        </ul>

        {/* Touch controls for mobile */}
        <div className="flex gap-4 justify-center md:hidden mt-4">
          <button
            type="button"
            onTouchStart={() => { touch.current.left = true; }}
            onTouchEnd={() => { touch.current.left = false; }}
            onTouchCancel={() => { touch.current.left = false; }}
            onMouseDown={() => { touch.current.left = true; }}
            onMouseUp={() => { touch.current.left = false; }}
            onMouseLeave={() => { touch.current.left = false; }}
            onPointerLeave={() => { touch.current.left = false; }}
            className="w-20 h-20 rounded-lg bg-plank border-2 border-plank-edge text-3xl text-sand active:bg-plank-edge select-none touch-none"
          >
            ←
          </button>
          <button
            type="button"
            onTouchStart={() => { touch.current.right = true; }}
            onTouchEnd={() => { touch.current.right = false; }}
            onTouchCancel={() => { touch.current.right = false; }}
            onMouseDown={() => { touch.current.right = true; }}
            onMouseUp={() => { touch.current.right = false; }}
            onMouseLeave={() => { touch.current.right = false; }}
            onPointerLeave={() => { touch.current.right = false; }}
            className="w-20 h-20 rounded-lg bg-plank border-2 border-plank-edge text-3xl text-sand active:bg-plank-edge select-none touch-none"
          >
            →
          </button>
          <button
            type="button"
            onTouchStart={() => { touch.current.jump = true; }}
            onTouchEnd={() => { touch.current.jump = false; }}
            onTouchCancel={() => { touch.current.jump = false; }}
            onMouseDown={() => { touch.current.jump = true; }}
            onMouseUp={() => { touch.current.jump = false; }}
            onMouseLeave={() => { touch.current.jump = false; }}
            onPointerLeave={() => { touch.current.jump = false; }}
            className="w-20 h-20 rounded-lg bg-gold border-2 border-gold/50 text-xl text-dusk font-western active:bg-gold/90 select-none touch-none"
          >
            Jump
          </button>
        </div>
      </div>
    </main>
  );
}
