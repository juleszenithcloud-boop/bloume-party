"use client";

import { E } from "@/components/E";
import type { Send } from "@/lib/client";
import { SOUNDS, SOUND_NAMES } from "@/shared/sounds";

export function SoundBoard({ send }: { send: Send }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {SOUND_NAMES.map((sound) => (
        <button key={sound} type="button" className="sticker flex min-h-24 border-0 touch-manipulation flex-col items-center justify-center gap-1 rounded-2xl bg-card p-2 select-none" onClick={() => send("fx:send", { sound })}>
          <span aria-hidden className="text-4xl"><E>{SOUNDS[sound][0]}</E></span>
          <span className="text-sm font-bold">{SOUNDS[sound][1]}</span>
        </button>
      ))}
    </div>
  );
}
