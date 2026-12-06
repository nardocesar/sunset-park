"use client";

import { useState } from "react";
import { detectLocale } from "@/lib/i18n";

interface Props {
  onClose: () => void;
  onCreate: (customName: string) => void;
}

export default function PrivateRoomModal({ onClose, onCreate }: Props) {
  const [customName, setCustomName] = useState("");
  const [locale] = useState(detectLocale);
  const isValid = customName.trim().length > 0 && customName.length <= 32;

  const t = {
    title: locale === "pt" ? "Criar Sala Privada" : "Create Private Room",
    description:
      locale === "pt"
        ? "Dê um nome personalizado à sua sala. Apenas membros com Sunset Pass podem criar salas privadas."
        : "Give your room a custom name. Only Sunset Pass members can create private rooms.",
    label: locale === "pt" ? "Nome da sala" : "Room name",
    placeholder: locale === "pt" ? "Ex: Sala dos Amigos" : "e.g. Friends Room",
    cancel: locale === "pt" ? "Cancelar" : "Cancel",
    create: locale === "pt" ? "Criar" : "Create",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-lg bg-dusk border-2 border-gold p-6 shadow-xl">
        <h2 className="font-western text-2xl text-gold mb-3">{t.title}</h2>
        <p className="text-sm text-sand/80 mb-4">{t.description}</p>

        <label className="block mb-4">
          <span className="text-sm text-sand mb-2 block">{t.label}</span>
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value.slice(0, 32))}
            placeholder={t.placeholder}
            maxLength={32}
            autoFocus
            className="w-full rounded border-2 border-plank-edge bg-plank px-3 py-2 text-base text-sand"
          />
          <span className="text-xs text-dust mt-1 block">{customName.length}/32</span>
        </label>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded border-2 border-plank-edge bg-plank px-4 py-2 text-sand hover:bg-plank-edge transition-colors"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => isValid && onCreate(customName.trim())}
            disabled={!isValid}
            className="flex-1 rounded bg-gold px-4 py-2 font-western text-lg text-dusk disabled:opacity-40 hover:bg-gold/90 transition-colors"
          >
            {t.create}
          </button>
        </div>
      </div>
    </div>
  );
}
