"use client";

import { useCallback, useState } from "react";
import type { Fx } from "@/shared/games";
import { playSound } from "./sounds";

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
