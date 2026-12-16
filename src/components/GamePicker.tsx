"use client";

import { E } from "@/components/E";
import { useState } from "react";
import type { Send } from "@/lib/client";
import { cn } from "@/lib/utils";
import { GAME_COLORS } from "@/shared/colors";
import { MIN_PLAYERS_FOR_TEAMS, MIN_PLAYERS_TO_PLAY } from "@/shared/constants";
import { GAME_TYPES, GAMES } from "@/shared/games";
import type { RoomView } from "@/shared/types";

/** Choix du jeu par l'hôte, avec le mode 18+. */
export function GamePicker({ view, send, className }: { view: RoomView; send: Send; className?: string }) {
  const [adult, setAdult] = useState(false);
  const [teams, setTeams] = useState(false);
  const enough = view.players.filter((p) => p.connected).length >= MIN_PLAYERS_TO_PLAY;
  return (
    <div className="flex flex-col gap-3">
      <label className="flex min-h-11 items-center gap-3 glass rounded-2xl px-4 font-semibold">
        <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="size-6 accent-pink" />
        <E>🌶️ Mode 18+ (blagues entre adultes)</E>
      </label>
      <label className="flex min-h-11 items-center gap-3 glass rounded-2xl px-4 font-semibold">
        <input type="checkbox" checked={teams} onChange={(e) => setTeams(e.target.checked)} className="size-6 accent-pink" />
        <E>⚔️ Duel en équipes ({MIN_PLAYERS_FOR_TEAMS} joueurs min.)</E>
      </label>
      {!enough && <p className="text-muted-foreground">Il faut au moins {MIN_PLAYERS_TO_PLAY} joueurs pour lancer un jeu.</p>}
      <div className={cn("grid grid-cols-2 gap-3", className)}>
        {GAME_TYPES.map((type, i) => (
          <button
            key={type}
            type="button"
            disabled={!enough}
            onClick={() => send("game:start", { type, adult, teams })}
            style={{ backgroundImage: GAME_COLORS[type], animationDelay: `${Math.min(i, 10) * 40}ms` }}
            className="rise tile relative flex min-h-40 flex-col justify-end overflow-hidden rounded-3xl p-3 text-left disabled:opacity-60"
          >
            <span aria-hidden className="absolute -top-1 right-0 rotate-12 text-6xl"><E>{GAMES[type].icon}</E></span>
            <span className="relative mt-12 block text-lg leading-tight font-black">
              {GAMES[type].name} {adult && GAMES[type].adult && <E>🌶️</E>}
            </span>
            <span className="relative block text-xs leading-snug text-white/85">{GAMES[type].rule}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
