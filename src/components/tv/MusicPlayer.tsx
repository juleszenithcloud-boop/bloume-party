"use client";

import { E } from "@/components/E";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Send } from "@/lib/client";
import type { TrackView } from "@/shared/types";

interface YTPlayer {
  loadVideoById(id: string): void;
  stopVideo(): void;
  playVideo(): void;
  destroy(): void;
}

interface YTApi {
  Player: new (element: HTMLElement, options: object) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YTApi> | null = null;

function loadApi(): Promise<YTApi> {
  api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = null;
      script.remove();
      reject(new Error("YouTube injoignable"));
    };
    document.head.appendChild(script);
  });
  return api;
}

const ERROR_DELAY_MS = 4000;

export function MusicPlayer({ current, canPlay, send, autoSound = false }: { current: TrackView | null; canPlay: boolean; send: Send; autoSound?: boolean }) {
  const [sound, setSound] = useState(autoSound);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  /** Titre chargé dans le lecteur : les événements de YouTube le concernent. */
  const loaded = useRef<string | null>(null);
  const errorTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Le lecteur n'est créé qu'après le clic « Activer le son », puis réutilisé.
  useEffect(() => {
    if (!sound || !canPlay) return;
    let cancelled = false;
    loadApi()
      .then((YT) => {
        if (cancelled || !host.current) return;
        const element = document.createElement("div");
        host.current.replaceChildren(element);
        player.current = new YT.Player(element, {
          width: "100%",
          height: "100%",
          playerVars: { autoplay: 1, rel: 0, playsinline: 1 },
          events: {
            onReady: () => setReady(true),
            onStateChange: (e: { data: number }) => {
              if (e.data === 1) setBlocked(false);
              if (e.data === 0 && loaded.current) void send("music:ended", { trackId: loaded.current });
            },
            onAutoplayBlocked: () => setBlocked(true),
            onError: () => {
              const trackId = loaded.current;
              if (!trackId) return;
              setProblem("Vidéo illisible, on passe à la suivante…");
              clearTimeout(errorTimer.current);
              errorTimer.current = setTimeout(() => void send("music:error", { trackId }), ERROR_DELAY_MS);
            },
          },
        });
      })
      .catch(() => {
        setProblem("Impossible de joindre YouTube. Vérifie la connexion internet.");
        setSound(false);
      });
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
      loaded.current = null;
      setReady(false);
    };
  }, [sound, canPlay, send]);

  useEffect(() => {
    if (!ready || !player.current || loaded.current === (current?.id ?? null)) return;
    clearTimeout(errorTimer.current);
    setProblem(null);
    loaded.current = current?.id ?? null;
    if (current) player.current.loadVideoById(current.videoId);
    else player.current.stopVideo();
  }, [ready, current]);

  return (
    <Card className="w-full gap-2 p-3">
      <div className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded-lg bg-black">
        <div ref={host} className="absolute inset-0" />
        {!sound && current && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current.thumbnail} alt="" className="absolute inset-0 size-full object-cover opacity-50" />
        )}
        {canPlay && (!sound || blocked) && (
          <div className="absolute inset-0 grid place-items-center">
            <Button
              size="lg"
              className="font-bold"
              onClick={() => {
                setProblem(null);
                setBlocked(false);
                if (sound) player.current?.playVideo();
                else setSound(true);
              }}
            >
              <E>🔊 Activer le son</E>
            </Button>
          </div>
        )}
      </div>
      {!canPlay && <p className="text-sm text-muted-foreground">La musique est lue par l’écran qui a créé le salon.</p>}
      {problem && <p role="alert" className="font-bold text-pink">{problem}</p>}
      <p className="line-clamp-2 text-[clamp(1rem,1.3vw,1.6rem)] font-bold">{current ? current.title : "Aucun titre en cours"}</p>
      {current && <p className="text-muted-foreground">proposé par {current.addedByName}</p>}
    </Card>
  );
}
