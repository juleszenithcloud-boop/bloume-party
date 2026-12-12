"use client";

import { Card } from "@/components/ui/card";
import { useCountdown } from "@/lib/client";
import { cn } from "@/lib/utils";
import { questionText } from "@/shared/question";
import type { GameView, RoomView } from "@/shared/types";

export function GameBoard({ view, game }: { view: RoomView; game: GameView }) {
  if (game.phase === "podium") return <Podium game={game} />;
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-[3vh] text-center">
      <p className="text-[clamp(1.2rem,2vw,2.5rem)] font-semibold text-muted-foreground">Manche {game.round}/{game.totalRounds}</p>
      <h1 className="neon max-w-[20ch] text-[clamp(2rem,4.2vw,5rem)] leading-tight font-black text-balance">
        {questionText(game.question)}
      </h1>
      {game.phase === "question" ? <Timer key={game.round} game={game} total={view.players.length} /> : <Reveal game={game} />}
    </div>
  );
}

function Timer({ game, total }: { game: GameView; total: number }) {
  const seconds = useCountdown(game.remainingMs);
  return (
    <>
      <p className={cn("text-[clamp(4rem,9vw,11rem)] leading-none font-black tabular-nums", seconds <= 5 && "text-pink")}>{seconds}</p>
      <p className="text-[clamp(1.2rem,2vw,2.5rem)]">Votez sur vos téléphones · {game.voted.length}/{total}</p>
    </>
  );
}

function Reveal({ game }: { game: GameView }) {
  if (game.results.length === 0) return <p className="text-[clamp(1.5rem,3vw,3.5rem)] font-bold">Personne n’a voté 🙈</p>;
  return (
    <>
      {game.winners.length === 0 && <p className="text-[clamp(1.5rem,2.6vw,3rem)] font-bold">Pas de majorité, aucun point !</p>}
      {game.winners.length > 1 && <p className="text-[clamp(1.5rem,2.6vw,3rem)] font-bold">Égalité !</p>}
      <ul className="flex flex-wrap justify-center gap-4">
        {game.results.map((r, i) => (
          <li key={r.playerId} style={{ animationDelay: `${(game.results.length - 1 - i) * 0.4}s` }} className="animate-pop">
            <Card className={cn("min-w-44 items-center gap-1 p-4", game.winners.includes(r.playerId) && "glow border-4 border-pink")}>
              <span className="text-[clamp(3rem,5vw,6rem)] leading-none">{r.avatar}</span>
              <span className="text-[clamp(1.3rem,2vw,2.5rem)] font-black">{r.pseudo}</span>
              <span className="text-[clamp(1.1rem,1.6vw,2rem)]">{r.votes} voix</span>
              <span className="text-xl">{r.voters.join(" ")}</span>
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
              <p key={p.playerId} className="text-[clamp(1.2rem,2vw,2.5rem)] font-bold">{p.avatar} {p.pseudo}<br /><span className="text-pink">{p.points} {p.points > 1 ? "pts" : "pt"}</span></p>
            ))}
            <div className={cn("w-full rounded-t-2xl bg-primary pt-2 text-5xl", place === 1 ? "h-[20vh] glow" : place === 2 ? "h-[13vh]" : "h-[8vh]")}>
              {["🥇", "🥈", "🥉"][place - 1]}
            </div>
          </div>
        ))}
      </div>
      {rest.length > 0 && <p className="text-[clamp(1rem,1.4vw,1.8rem)] text-muted-foreground">{rest.map((p) => `${p.avatar} ${p.pseudo} ${p.points}`).join(" · ")}</p>}
    </div>
  );
}
