"use client";

import { useCallback, useState } from "react";
import type { Fx } from "@/shared/games";

let audio: AudioContext | null = null;

/** Bruitages synthétisés : aucun fichier son à télécharger. */
export function playSound(name: NonNullable<Fx["sound"]>) {
  audio ??= new AudioContext();
  const ctx = audio;
  void ctx.resume();
  const tone = (type: OscillatorType, from: number, to: number, start: number, length: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const at = ctx.currentTime + start;
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.2, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length);
  };
  if (name === "klaxon") [0, 0.25, 0.5].forEach((t) => [440, 554].forEach((f) => tone("sawtooth", f, f, t, 0.22)));
  if (name === "trombone") [311, 294, 277, 220].forEach((f, i) => tone("sawtooth", f, f * 0.93, i * 0.35, i === 3 ? 0.9 : 0.33));
  if (name === "boum") tone("square", 160, 25, 0, 1.2);
  if (name === "bravo") for (let i = 0; i < 40; i++) tone("square", 900 + Math.random() * 2000, 200, i * 0.035 + Math.random() * 0.02, 0.03);
}

/** Emojis qui s'envolent sur la télé quand les joueurs réagissent. */
export function useEffects() {
  const [items, setItems] = useState<{ id: number; emoji: string; from: string; left: number }[]>([]);
  const onFx = useCallback((fx: Fx) => {
    if (fx.sound) playSound(fx.sound);
    if (!fx.emoji) return;
    const id = Math.random();
    setItems((list) => [...list.slice(-30), { id, emoji: fx.emoji!, from: fx.from, left: 5 + Math.random() * 88 }]);
    setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 3000);
  }, []);
  const layer = (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {items.map((i) => (
        <span key={i.id} className="animate-fly absolute bottom-0 flex flex-col items-center" style={{ left: `${i.left}%` }}>
          <span className="text-[5vw]">{i.emoji}</span>
          <span className="text-lg font-bold">{i.from}</span>
        </span>
      ))}
    </div>
  );
  return { onFx, layer };
}
