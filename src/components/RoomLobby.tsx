"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { MAX_PLAYERS } from "@/game/engine/constants";
import { LEVELS, WORLDS } from "@/game/levels";
import { COWBOY_NAMES, PLAYER_COLORS } from "@/game/render";
import type { ClientMsg, MemberView, RoomView, ServerMsg } from "@/net/protocol";
import { detectClientLocale, t, type Locale } from "@/lib/i18n";
import { trackClientEvent } from "@/lib/trackClientEvent";
import Portrait from "./Portrait";

type Props = {
  room: RoomView;
  you: string;
  send: (msg: ClientMsg) => void;
  hasSunsetPass?: boolean;
  subscribe?: (listener: (msg: ServerMsg) => void) => () => void;
  notice?: Extract<ServerMsg, { t: "notice" }> | null;
};

function getLocale() {
  return detectClientLocale();
}

/** Online lobby: each player chooses their cowboy; host picks level and starts. */
export default function RoomLobby({ room, you, send, hasSunsetPass, subscribe, notice }: Props) {
  const me = room.members.find((m) => m.id === you);
  const isHost = me?.host ?? false;
  const host = room.members.find((m) => m.host);
  const online = room.members.filter((m) => m.online).length;
  const filled = room.members.length;
  const picked = LEVELS.find((l) => l.slug === room.slug);
  const [copied, setCopied] = useState(false);
  const [toastNick, setToastNick] = useState<string | null>(null);
  const locale = useSyncExternalStore(() => () => {}, getLocale, () => "en" as Locale);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") send({ t: "cowboy", dir: -1 });
      if (e.code === "ArrowRight" || e.code === "KeyD") send({ t: "cowboy", dir: 1 });
      if (e.code === "Enter" && isHost) send({ t: "start" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [send, isHost]);

  useEffect(() => {
    if (notice?.kind === "left") setToastNick(notice.nick);
  }, [notice]);

  useEffect(() => {
    if (!subscribe) return;
    return subscribe((msg) => {
      if (msg.t === "notice" && msg.kind === "left") setToastNick(msg.nick);
    });
  }, [subscribe]);

  useEffect(() => {
    if (!toastNick) return;
    const id = setTimeout(() => setToastNick(null), 8000);
    return () => clearTimeout(id);
  }, [toastNick]);

  const copy = () => {
    navigator.clipboard?.writeText(location.href).then(() => setCopied(true), () => {});
  };

  const hostNick = host?.nick ?? (locale === "pt" ? "o anfitrião" : "the host");

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 bg-dusk bg-[linear-gradient(to_bottom,#2b1846,#1d1118_420px)] p-6 pb-28 text-sand md:pb-6">
      {toastNick && (
        <div
          data-testid="leave-toast"
          className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border-2 border-gold bg-dusk/95 px-4 py-2 text-sm text-sand shadow-lg"
        >
          {t("lobby.playerLeft", locale, { nick: toastNick })}
        </div>
      )}

      <header className="flex w-full max-w-4xl flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-western text-4xl text-gold">
            {room.customName ? room.customName : `Room ${room.code}`}
          </h1>
          {room.customName && <p className="text-sm text-dust">Code: {room.code}</p>}
        </div>
        <button type="button" onClick={copy} className="rounded border-2 border-gold px-3 py-1 text-sm text-gold">
          {copied ? t("lobby.linkCopied", locale) : t("lobby.copyLink", locale)}
        </button>
      </header>

      {room.state !== "lobby" && (
        <p className="rounded bg-plank px-4 py-2 text-sm">A level is being played. You will join the next one.</p>
      )}

      {/* Show "Want a hat?" link if 2+ members and no Pass — always new tab */}
      {online >= 2 && !hasSunsetPass && (
        <a
          href="/apoie?src=lobby"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackClientEvent("pass_clicked", { placement: "lobby" })}
          className="text-sm text-gold hover:underline"
        >
          {t("pass.wantHat", locale)}
        </a>
      )}

      {/* Mobile: collapse empty slots into one waiting line */}
      <p className="w-full max-w-4xl text-center text-sm text-dust md:hidden" data-testid="waiting-friends">
        {t("lobby.waitingFriends", locale, { count: filled })}
      </p>

      <ol className="grid w-full max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: MAX_PLAYERS }, (_, i) => {
          const member = room.members[i];
          // On mobile, skip empty slots (shown as waiting line above)
          if (!member) {
            return (
              <li
                key={i}
                className="hidden h-48 flex-col items-center justify-center rounded-lg border-2 border-dashed border-plank-edge bg-dusk/70 text-dust md:flex"
                aria-label={`Player ${i + 1} slot empty`}
              >
                <span className="font-western text-lg">P{i + 1}</span>
                <span className="text-xs">waiting</span>
              </li>
            );
          }
          return <MemberCard key={member.id} index={i} member={member} mine={member.id === you} send={send} locale={locale} />;
        })}
      </ol>

      <section className="grid w-full max-w-4xl gap-3 rounded-lg bg-dusk/80 p-4">
        <p data-testid="picked" className="text-center">
          {picked ? (
            <>
              Level:{" "}
              <b className="text-gold">
                {picked.slug} · {picked.name}
              </b>
            </>
          ) : isHost ? (
            t("lobby.pickOrRandom", locale)
          ) : (
            t("lobby.waitingHostPick", locale, { host: hostNick })
          )}
        </p>

        {!isHost && room.state === "lobby" && (
          <p data-testid="waiting-host-start" className="text-center font-western text-xl text-gold">
            {t("lobby.waitingHostStart", locale, { host: hostNick })}
          </p>
        )}

        {isHost && (
          <>
            <div className="hidden justify-center gap-3 md:flex">
              <button
                type="button"
                onClick={() => send({ t: "pick", slug: "random" })}
                className="rounded border-2 border-gold px-4 py-2 font-western text-lg text-gold"
              >
                {t("lobby.random", locale)}
              </button>
              <button
                type="button"
                data-testid="start-button"
                onClick={() => send({ t: "start" })}
                disabled={!picked || online < 2 || room.state !== "lobby"}
                className="rounded bg-gold px-6 py-2 font-western text-xl text-dusk disabled:opacity-40"
              >
                {online < 2 ? t("lobby.needsPlayers", locale) : (
                  <>
                    {t("lobby.start", locale)}
                    <span className="hidden [@media(pointer:fine)]:inline"> (Enter)</span>
                  </>
                )}
              </button>
            </div>
            <div className="grid max-h-80 gap-3 overflow-y-auto">
              {WORLDS.map((w, wi) => (
                <div key={w.name} className="grid gap-1">
                  <h2 className="font-western text-gold">
                    World {wi + 1} · {w.name}
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {LEVELS.filter((l) => l.slug.startsWith(`${wi + 1}-`)).map((l) => (
                      <button
                        key={l.slug}
                        type="button"
                        onClick={() => send({ t: "pick", slug: l.slug })}
                        className={`rounded border-2 px-3 py-1 text-sm ${l.slug === room.slug ? "border-gold bg-gold text-dusk" : "border-plank-edge bg-plank"}`}
                      >
                        {l.slug} · {l.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <p className="text-sm text-dust">{t("lobby.changeCowboy", locale)}</p>

      {/* Mobile sticky Start for host */}
      {isHost && room.state === "lobby" && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-plank-edge bg-dusk/95 p-3 md:hidden">
          <div className="mx-auto flex max-w-4xl gap-3">
            <button
              type="button"
              onClick={() => send({ t: "pick", slug: "random" })}
              className="rounded border-2 border-gold px-4 py-3 font-western text-lg text-gold"
            >
              {t("lobby.random", locale)}
            </button>
            <button
              type="button"
              data-testid="start-button-mobile"
              onClick={() => send({ t: "start" })}
              disabled={!picked || online < 2}
              className="flex-1 rounded bg-gold px-6 py-3 font-western text-xl text-dusk disabled:opacity-40"
            >
              {online < 2 ? t("lobby.needsPlayers", locale) : t("lobby.start", locale)}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function MemberCard({
  index,
  member,
  mine,
  send,
  locale,
}: {
  index: number;
  member: MemberView;
  mine: boolean;
  send: Props["send"];
  locale: Locale;
}) {
  const color = PLAYER_COLORS[member.cowboy];
  return (
    <li
      data-testid={`member-${index}`}
      className={`flex h-48 flex-col items-center justify-between rounded-lg border-4 bg-plank p-2 shadow-lg ${member.online ? "" : "opacity-50"}`}
      style={{ borderColor: color }}
    >
      <span className="w-full truncate text-center font-semibold flex items-center justify-center gap-1" style={{ color }}>
        <span>{member.nick}</span>
        {member.host && <span>★</span>}
        {member.badge && <span className="text-gold" title="Sunset Pass Supporter">⭐</span>}
      </span>
      <Portrait cowboy={member.cowboy} />
      <span className="flex w-full items-center justify-between font-western text-base">
        {mine ? (
          <button type="button" aria-label="Previous cowboy" onClick={() => send({ t: "cowboy", dir: -1 })}>
            ◀
          </button>
        ) : (
          <span />
        )}
        {COWBOY_NAMES[member.cowboy]}
        {mine ? (
          <button type="button" aria-label="Next cowboy" onClick={() => send({ t: "cowboy", dir: 1 })}>
            ▶
          </button>
        ) : (
          <span />
        )}
      </span>
      <span className="text-[11px] text-dust">
        {member.online ? (mine ? "you" : "") : t("lobby.reconnecting", locale)}
      </span>
    </li>
  );
}
