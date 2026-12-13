"use client";

import { E } from "@/components/E";
import { ConfirmButton } from "@/components/common";
import { Card } from "@/components/ui/card";
import type { Send } from "@/lib/client";
import type { RoomView } from "@/shared/types";

export function RankingTab({ view, send, onLeave }: { view: RoomView; send: Send; onLeave: () => void }) {
  const ranked = [...view.players].sort((a, b) => b.score - a.score);
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2">
        {ranked.map((p) => (
          <li key={p.id}>
            <Card className="gap-2 p-3">
              <div className="flex items-center gap-3">
                <span className="w-6 font-black text-muted-foreground">{ranked.filter((x) => x.score > p.score).length + 1}</span>
                <span className="text-2xl"><E>{p.avatar}</E></span>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {p.pseudo} {p.isHost && <E>👑</E>} {!p.connected && <span className="text-sm text-muted-foreground">(absent)</span>}
                </span>
                <span className="font-black">{p.score}</span>
              </div>
              {view.isHost && p.id !== view.me && (
                <div className="flex gap-2">
                  <ConfirmButton className="flex-1" onConfirm={() => void send("host:kick", { playerId: p.id })}>Expulser</ConfirmButton>
                  <ConfirmButton className="flex-1" onConfirm={() => void send("host:setHost", { playerId: p.id })}>Nommer hôte</ConfirmButton>
                </div>
              )}
            </Card>
          </li>
        ))}
      </ol>
      <ConfirmButton onConfirm={onLeave}>Quitter le salon</ConfirmButton>
      {view.isHost && <ConfirmButton variant="destructive" onConfirm={() => void send("host:close", {})}>Fermer le salon pour tous</ConfirmButton>}
    </div>
  );
}
