"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { E } from "@/components/E";

/** Extrait du blind test : la vidéo reste masquée jusqu'à la révélation, pour cacher le titre. */
export function Clip({ videoId, start, revealed }: { videoId: string; start: number; revealed: boolean }) {
  // Un clic recrée le lecteur : utile si le navigateur a bloqué la lecture automatique.
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="relative aspect-video h-[24vh] min-h-32 max-w-full overflow-hidden rounded-2xl bg-card">
      <iframe key={attempt} title="Extrait" className="absolute inset-0 size-full" allow="autoplay; encrypted-media" src={`https://www.youtube.com/embed/${videoId}?autoplay=1&start=${start}&controls=0&rel=0&playsinline=1`} />
      {!revealed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card">
          <p className="animate-pulse text-4xl"><E>🎧</E></p>
          <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>Pas de son ? Relancer l’extrait</Button>
        </div>
      )}
    </div>
  );
}
