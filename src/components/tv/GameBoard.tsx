"use client";

import { Card } from "@/components/ui/card";
import { useCountdown } from "@/lib/client";
import { cn } from "@/lib/utils";
import { GAMES } from "@/shared/games";
import type { GameView, RoomView } from "@/shared/types";

export function GameBoard({ view, game }: { view: RoomView; game: GameView }) {
  if (game.phase === "podium") return <Podium game={game} />;
  const open = game.phase === "question" || game.phase === "vote";
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-[3vh] text-center">
      <p className="text-[clamp(1.2rem,1.8vw,2.3rem)] font-semibold text-muted-foreground">
        {GAMES[game.type].icon} {GAMES[game.type].name} · Manche {game.round}/{game.totalRounds} {game.adult && "🌶️"}
      </p>
      <h1 className="neon max-w-[24ch] text-[clamp(1.8rem,3.6vw,4.5rem)] leading-tight font-black text-balance">{game.prompt}</h1>
      {open ? <Waiting key={`${game.round}-${game.phase}`} game={game} total={view.players.length} /> : <Reveal game={game} />}
    </div>
  );
}

function Waiting({ game, total }: { game: GameView; total: number }) {
  const seconds = useCountdown(game.remainingMs);
  const shown = game.type !== "susceptible" && game.type !== "jamais" ? game.choices : [];
  return (
    <>
      {shown.length > 0 && (
        <ul className="grid w-full max-w-5xl grid-cols-2 gap-3">
          {shown.map((c) => (
            <li key={c.id} className="rounded-2xl border-2 bg-card p-3 text-[clamp(1.2rem,2vw,2.6rem)] font-bold break-words">{c.label}</li>
          ))}
        </ul>
      )}
      <p className={cn("text-[clamp(3.5rem,7vw,9rem)] leading-none font-black tabular-nums", seconds <= 5 && "text-pink")}>{seconds}</p>
      <p className="text-[clamp(1.2rem,1.8vw,2.3rem)]">
        {game.phase === "vote" ? "Votez pour la meilleure" : "Répondez sur vos téléphones"} · {game.answered.length}/{total}
      </p>
    </>
  );
}

function Reveal({ game }: { game: GameView }) {
  const majority = game.type === "susceptible" || game.type === "prefer";
  const winners = game.results.filter((r) => r.win).length;
  return (
    <>
      {game.solution && <p className="animate-pop text-[clamp(2rem,4vw,5rem)] font-black text-pink">Réponse : {game.solution}</p>}
      {majority && winners === 0 && <p className="text-[clamp(1.4rem,2.4vw,3rem)] font-bold">Pas de majorité, aucun point !</p>}
      {majority && winners > 1 && <p className="text-[clamp(1.4rem,2.4vw,3rem)] font-bold">Égalité !</p>}
      {game.results.length === 0 && <p className="text-[clamp(1.4rem,2.4vw,3rem)] font-bold">Personne n’a répondu 🙈</p>}
      <ul className="flex flex-wrap justify-center gap-4">
        {game.results.map((r, i) => (
          <li key={r.id} style={{ animationDelay: `${Math.min(game.results.length - 1 - i, 8) * 0.3}s` }} className="animate-pop">
            <Card className={cn("max-w-[24rem] min-w-44 items-center gap-1 p-4", r.win && "glow border-4 border-pink")}>
              {r.avatar && <span className="text-[clamp(2.5rem,4vw,5rem)] leading-none">{r.avatar}</span>}
              <span className="text-[clamp(1.2rem,1.8vw,2.3rem)] font-black break-words">{r.label}</span>
              {r.detail && <span className="text-[clamp(1.1rem,1.5vw,1.9rem)] text-muted-foreground">{r.detail}</span>}
              {game.type !== "estimation" && <span className="text-xl">{r.voters.join(" ") || "—"}</span>}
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
      <h1 className="neon text-[clamp(2.5rem,5vw,6rem)] font-black">🏆 Podium</h1>
      <div className="flex items-end justify-center gap-4">
        {steps.map(({ place, players }) => (
          <div key={place} style={{ animationDelay: `${(3 - place) * 0.6}s` }} className="animate-pop flex w-[16vw] min-w-24 flex-col items-center gap-2">
            {players.map((p) => (
              <p key={p.playerId} className="text-[clamp(1.2rem,2vw,2.5rem)] font-bold">
                {p.avatar} {p.pseudo}
                <br />
                <span className="text-pink">{p.points} {p.points > 1 ? "pts" : "pt"}</span>
              </p>
            ))}
            <div className={cn("w-full rounded-t-2xl bg-primary pt-2 text-5xl", place === 1 ? "glow h-[20vh]" : place === 2 ? "h-[13vh]" : "h-[8vh]")}>
              {["🥇", "🥈", "🥉"][place - 1]}
            </div>
          </div>
        ))}
      </div>
      {rest.length > 0 && <p className="text-[clamp(1rem,1.4vw,1.8rem)] text-muted-foreground">{rest.map((p) => `${p.avatar} ${p.pseudo} ${p.points}`).join(" · ")}</p>}
    </div>
  );
}
