"use client";

import { useEffect, useRef, useState } from "react";
import { sharedAudio } from "@/game/audio";
import { VIEW_H, VIEW_W } from "@/game/engine/constants";
import { parseLevel } from "@/game/engine/level";
import { createWorld, resetWorld, step, type World } from "@/game/engine/world";
import { combineInput, createKeyboard, readSoloInput } from "@/game/input";
import { SOLO } from "@/game/levels";
import { PLAYER_COLORS, render, type PlayerCosmetics } from "@/game/render";
import { STEP_MS } from "@/net/clock";
import { trackClientEvent } from "@/lib/trackClientEvent";
import Link from "next/link";

const SCALE = 3;

const formatTime = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

declare global {
  interface Window {
    __sunsetPark?: { world: World };
  }
}

type Props = {
  onComplete?: () => void;
};

/** Solo game: runs entirely client-side, no network. */
export default function SoloGame({ onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState({ elapsed: 0, resets: 0 });
  const [cleared, setCleared] = useState<{ timeMs: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const [started, setStarted] = useState(false);
  const touch = useRef({ left: false, right: false, jump: false });
  const trackedEvents = useRef({ opened: false, startClicked: false, started: false, completed: false });
  const def = SOLO;

  // Track solo_opened when component mounts (once per page load)
  useEffect(() => {
    if (!trackedEvents.current.opened) {
      trackedEvents.current.opened = true;
      trackClientEvent("solo_opened");
    }
  }, []);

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
        resetWorld(world);
      }
      if (e.code === "KeyM") {
        audio.setMuted(!audio.muted());
        setMuted(audio.muted());
      }
    };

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

        for (const e of world.events) audio.play(e);
      }

      window.__sunsetPark = { world };
      render(ctx, world, [0], cosmetics);

      if (now - hudAt > 200) {
        hudAt = now;
        setHud({ elapsed: world.frame * STEP_MS, resets: world.resets });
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

  if (!started) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-dusk p-4">
        <div className="flex w-full max-w-[960px] flex-col gap-6 items-center text-center">
          <div className="text-sand space-y-4">
            <h1 className="font-western text-5xl text-gold">Try it solo</h1>
            <p className="text-lg max-w-2xl">
              Grab the key, then reach the door!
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
                <span className="flex-1">Touch buttons below</span>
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
          <span className="font-western text-base text-gold">{def.name}</span>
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
          {cleared && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-lg bg-dusk/90 text-sand p-6">
              <p className="font-western text-4xl text-gold">Level clear!</p>
              <p className="tabular-nums text-xl">{formatTime(cleared.timeMs)}</p>
              <div className="mt-4 space-y-3 text-center max-w-md">
                <p className="text-lg">
                  Nice work! But the real adventure needs friends.
                </p>
                <p className="text-dust">
                  65 levels of co-op puzzles await—invite someone to play together!
                </p>
                <div className="flex flex-col gap-3 pt-2">
                  <Link
                    href="/"
                    onClick={() => {
                      trackClientEvent("solo_coop_clicked");
                    }}
                    className="rounded bg-gold px-8 py-3 font-western text-xl text-dusk hover:bg-gold/90 transition-colors"
                  >
                    🎮 Play with a friend
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="rounded border-2 border-gold px-6 py-2 font-western text-lg text-gold hover:bg-gold/10"
                  >
                    Try again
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
