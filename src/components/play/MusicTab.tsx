"use client";

import { E } from "@/components/E";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Send } from "@/lib/client";
import { MAX_PENDING_TRACKS } from "@/shared/constants";
import type { RoomView, TrackView } from "@/shared/types";

function VoteButton({ track, value, send }: { track: TrackView; value: 1 | -1; send: Send }) {
  const active = track.myVote === value;
  return (
    <Button
      variant={active ? "default" : "outline"}
      aria-pressed={active}
      aria-label={`${value === 1 ? "Pour" : "Contre"} : ${track.title}`}
      className="h-12 min-w-16 text-lg"
      onClick={() => send("music:vote", { trackId: track.id, value: active ? 0 : value })}
    >
      <E>{value === 1 ? `👍 ${track.up}` : `👎 ${track.down}`}</E>
    </Button>
  );
}

export function MusicTab({ view, send }: { view: RoomView; send: Send }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = view.queue.filter((t) => t.addedBy === view.me).length;

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          if (await send("music:add", { url })) setUrl("");
          setBusy(false);
        }}
      >
        <label htmlFor="url" className="font-semibold">Propose un titre</label>
        <Input id="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Colle un lien YouTube" inputMode="url" autoComplete="off" />
        <Button size="lg" type="submit" disabled={busy || !url.trim()}>
          {busy ? "Ajout…" : "Ajouter à la file"}
        </Button>
        <p className="text-sm text-muted-foreground">{mine}/{MAX_PENDING_TRACKS} titres en attente</p>
      </form>

      {view.current && (
        <Card className="gap-2 border-pink p-4">
          <p className="text-sm font-semibold text-pink">En cours · {view.current.addedByName}</p>
          <p className="font-bold">{view.current.title}</p>
          {view.isHost && (
            <Button variant="outline" onClick={() => send("music:skip", { trackId: view.current!.id })}><E>⏭ Passer</E></Button>
          )}
        </Card>
      )}

      <ul className="flex flex-col gap-3">
        {view.queue.map((track) => (
          <li key={track.id}>
            <Card className="gap-3 p-3">
              <div className="flex gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={track.thumbnail} alt="" className="h-14 w-24 rounded-lg object-cover" />
                <div className="min-w-0">
                  <p className="line-clamp-2 font-semibold">{track.title}</p>
                  <p className="text-sm text-muted-foreground">par {track.addedByName}</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <VoteButton track={track} value={1} send={send} />
                <span className="text-lg font-black">{track.score > 0 ? `+${track.score}` : track.score}</span>
                <VoteButton track={track} value={-1} send={send} />
              </div>
            </Card>
          </li>
        ))}
      </ul>
      {view.queue.length === 0 && <p className="text-center text-muted-foreground">La file est vide.</p>}
    </div>
  );
}
