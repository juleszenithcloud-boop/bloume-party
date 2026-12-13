"use client";

import { E } from "@/components/E";
import type { Send } from "@/lib/client";
import { REACTIONS } from "@/shared/games";

/** Réactions envoyées sur la télé. */
export function Reactions({ send }: { send: Send }) {
  const button = "grid size-11 shrink-0 place-items-center rounded-full border bg-card text-2xl transition-transform active:scale-125";
  return (
    <div className="grid grid-cols-5 justify-items-center gap-2 px-4 pb-3">
      {REACTIONS.map((emoji) => (
        <button key={emoji} type="button" aria-label={`Réaction ${emoji}`} className={button} onClick={() => send("fx:send", { emoji })}><E>{emoji}</E></button>
      ))}
    </div>
  );
}
