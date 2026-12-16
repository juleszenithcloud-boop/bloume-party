"use client";

import { E } from "@/components/E";
import { useEffect } from "react";
import { Card } from "@/components/ui/card";
import { useCountdown } from "@/lib/client";
import { playSound } from "./sounds";
import { Drawing } from "../Drawing";
import { Clip } from "./Clip";
import { cn } from "@/lib/utils";
import { GAME_COLORS } from "@/shared/colors";
import { GAMES } from "@/shared/games";
import type { GameView, RoomView } from "@/shared/types";

export function GameBoard({ view, game, canPlay }: { view: RoomView; game: GameView; canPlay: boolean }) {
  if (game.phase === "podium") return <Podium game={game} />;
  const open = game.phase === "question" || game.phase === "vote";
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-[2vh] text-center">
      <p style={{ backgroundImage: GAME_COLORS[game.type] }} className="tile rise rounded-full px-6 py-2 text-[clamp(1.2rem,1.8vw,2.3rem)] font-black">
        <E>{GAMES[game.type].icon}</E> {GAMES[game.type].name} · Manche {game.round}/{game.totalRounds} {game.adult && <E>🌶️</E>}
      </p>
      {!game.clip && <h1 className="neon max-w-[24ch] text-[clamp(1.8rem,3.6vw,4.5rem)] leading-tight font-black text-balance"><E>{game.prompt}</E></h1>}
      {canPlay && game.clip && <Clip key={game.round} {...game.clip} revealed={game.phase === "reveal"} />}
      {game.multiplier > 1 && <p className="animate-pop text-[clamp(1.8rem,3vw,4rem)] font-black text-pink"><E>⚡</E> Points ×{game.multiplier} !</p>}
      {open && game.type === "bombe" ? <BombBoard view={view} game={game} /> : open && game.type === "reflexe" ? <div className={cn("grid aspect-video w-full max-w-3xl place-items-center rounded-3xl text-[6vw] font-black", game.go ? "bg-[#30d158] text-black" : "bg-destructive")}>{game.go ? "TAPEZ !" : "Attendez…"}</div> : open && game.type === "tape" ? <TapBoard game={game} /> : open && game.type === "tabou" ? <TabooBoard view={view} game={game} /> : open && game.type === "dessin" ? <DrawBoard view={view} game={game} /> : open ? <Waiting key={`${game.round}-${game.phase}`} game={game} total={view.players.length} /> : <Reveal game={game} />}
    </div>
  );
}

function Waiting({ game, total }: { game: GameView; total: number }) {
  const seconds = useCountdown(game.remainingMs);
  const shown = !["susceptible", "jamais", "imposteur"].includes(game.type) ? game.choices : [];
  return (
    <>
      {shown.length > 0 && (
        <ul className="grid w-full max-w-5xl grid-cols-2 gap-3">
          {shown.map((c) => (
            <li key={c.id} className="rounded-2xl border-2 bg-card p-3 text-[clamp(1.2rem,2vw,2.6rem)] font-bold break-words"><E>{c.label}</E></li>
          ))}
        </ul>
      )}
      <p className={cn("text-[clamp(2.5rem,5vw,7rem)] leading-none font-black tabular-nums", seconds <= 5 && "text-pink")}>{seconds}</p>
      <p className="text-[clamp(1.2rem,1.8vw,2.3rem)]">
        {game.phase === "vote" ? (game.type === "menteur" ? "Où est la vérité ?" : game.type === "auteur" ? "Qui a écrit ça ?" : game.type === "actionverite" ? "C’est réussi ? Votez" : "Votez pour la meilleure") : game.type === "actionverite" ? "Choisis sur ton téléphone" : `Répondez sur vos téléphones · ${game.answered.length}/${total}`}
      </p>
    </>
  );
}

function DrawBoard({ view, game }: { view: RoomView; game: GameView }) {
  const seconds = useCountdown(game.remainingMs);
  const drawer = view.players.find((p) => p.id === game.holder);
  return (
    <>
      <p className="text-[clamp(1.2rem,2vw,2.6rem)] font-bold"><E>{drawer?.avatar}</E> {drawer?.pseudo} dessine · {seconds} s · {game.answered.length} trouvé(s)</p>
      <Drawing strokes={game.strokes} className="aspect-square h-[55vh] max-w-full rounded-3xl bg-white" />
    </>
  );
}

function TabooBoard({ view, game }: { view: RoomView; game: GameView }) {
  const seconds = useCountdown(game.remainingMs);
  const speaker = view.players.find((p) => p.id === game.holder);
  return (
    <>
      <p className="text-[clamp(1.4rem,2.4vw,3rem)] font-bold"><E>{speaker?.avatar}</E> {speaker?.pseudo} fait deviner · {game.answered.length} trouvé(s)</p>
      <p className="text-[clamp(3rem,6vw,8rem)] leading-none font-black tabular-nums">{seconds}</p>
    </>
  );
}

function BombBoard({ view, game }: { view: RoomView; game: GameView }) {
  const holder = view.players.find((p) => p.id === game.holder);
  return (
    <>
      <p className="animate-pulse text-[10vw] leading-none"><E>💣</E></p>
      <p key={game.holder} className="animate-pop text-[clamp(2rem,4vw,5rem)] font-black"><E>{holder?.avatar}</E> {holder?.pseudo}</p>
    </>
  );
}

function TapBoard({ game }: { game: GameView }) {
  const seconds = useCountdown(game.remainingMs);
  const best = Math.max(1, ...game.results.map((r) => Number(r.detail)));
  return (
    <>
      <p className="text-[clamp(3rem,6vw,8rem)] leading-none font-black tabular-nums">{seconds}</p>
      <ul className="flex w-full max-w-4xl flex-col gap-2">
        {game.results.map((r) => (
          <li key={r.id} className="flex items-center gap-3 text-2xl font-bold">
            <span className="w-48 truncate text-right"><E>{r.avatar}</E> {r.label}</span>
            <span className="h-8 rounded-full bg-pink transition-all" style={{ width: `${(Number(r.detail) / best) * 60}%` }} />
            <span>{r.detail}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Reveal({ game }: { game: GameView }) {
  const bomb = game.type === "bombe";
  useEffect(() => {
    if (bomb) playSound("boum");
  }, [bomb]);
  const majority = game.type === "susceptible" || game.type === "prefer";
  const winners = game.results.filter((r) => r.win).length;
  return (
    <>
      {game.solution && <p className="animate-pop text-[clamp(2rem,4vw,5rem)] font-black text-pink">{game.solution}</p>}
      {majority && winners === 0 && <p className="text-[clamp(1.4rem,2.4vw,3rem)] font-bold">Pas de majorité, aucun point !</p>}
      {majority && winners > 1 && <p className="text-[clamp(1.4rem,2.4vw,3rem)] font-bold">Égalité !</p>}
      {game.results.length === 0 && <p className="text-[clamp(1.4rem,2.4vw,3rem)] font-bold"><E>Personne n’a répondu 🙈</E></p>}
      <ul className="flex flex-wrap justify-center gap-4">
        {game.results.map((r, i) => (
          <li key={r.id} style={{ animationDelay: `${Math.min(game.results.length - 1 - i, 8) * 0.3}s` }} className="animate-pop">
            <Card className={cn("max-w-[24rem] min-w-44 items-center gap-1 p-4", r.win && "border-2 border-pink")}>
              {r.avatar && <span className="text-[clamp(2.5rem,4vw,5rem)] leading-none"><E>{r.avatar}</E></span>}
              <span className="text-[clamp(1.2rem,1.8vw,2.3rem)] font-black break-words"><E>{r.label}</E></span>
              {r.detail && <span className="text-[clamp(1.1rem,1.5vw,1.9rem)] text-muted-foreground">{r.detail}</span>}
              {!["petitbac", "onde", "estimation", "bombe", "tape", "dessin", "tabou", "emoji", "anagramme", "reflexe"].includes(game.type) && <span className="text-xl"><E>{r.voters.join(" ") || "—"}</E></span>}
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}

function Podium({ game }: { game: GameView }) {
  // Les ex æquo partagent la même marche.
  const rank = (points: number) => game.scores.filter((s) => s.points > points).length + 1;
  const steps = [2, 1, 3].map((place) => ({ place, players: game.scores.filter((s) => rank(s.points) === place) }));
  const rest = game.scores.filter((s) => rank(s.points) > 3);
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-[3vh] text-center">
      <h1 className="neon text-[clamp(2.5rem,5vw,6rem)] font-black"><E>🏆 Podium</E></h1>
      {game.gage && (
        <p className="animate-pop rounded-2xl border-2 border-pink bg-card p-4 text-[clamp(1.3rem,2.2vw,3rem)] font-bold">
          <E>😈</E> Gage pour <E>{game.gage.avatar}</E> {game.gage.pseudo} : <E>{game.gage.text}</E>
        </p>
      )}
      <div className="flex items-end justify-center gap-4">
        {steps.map(({ place, players }) => (
          <div key={place} style={{ animationDelay: `${(3 - place) * 0.6}s` }} className="animate-pop flex w-[16vw] min-w-24 flex-col items-center gap-2">
            {players.map((p) => (
              <p key={p.playerId} className="text-[clamp(1.2rem,2vw,2.5rem)] font-bold">
                <E>{p.avatar}</E> {p.pseudo}
                <br />
                <span className="text-pink">{p.points} {p.points > 1 ? "pts" : "pt"}</span>
              </p>
            ))}
            <div className={cn("w-full rounded-t-2xl bg-primary pt-2 text-5xl", place === 1 ? "h-[20vh]" : place === 2 ? "h-[13vh]" : "h-[8vh]")}>
              <E>{["🥇", "🥈", "🥉"][place - 1]}</E>
            </div>
          </div>
        ))}
      </div>
      {rest.length > 0 && <p className="text-[clamp(1rem,1.4vw,1.8rem)] text-muted-foreground"><E>{rest.map((p) => `${p.avatar} ${p.pseudo} ${p.points}`).join(" · ")}</E></p>}
    </div>
  );
}
