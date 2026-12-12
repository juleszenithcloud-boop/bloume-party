"use client";

import { ConfirmButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCountdown, type Send } from "@/lib/client";
import { MIN_PLAYERS_TO_PLAY, ROUNDS_PER_GAME } from "@/shared/constants";
import { questionText } from "@/shared/question";
import type { GameView, RoomView } from "@/shared/types";

function Question({ view, game, send }: { view: RoomView; game: GameView; send: Send }) {
  const seconds = useCountdown(game.remainingMs);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-center text-sm font-semibold text-muted-foreground">
        Manche {game.round}/{game.totalRounds} · {seconds} s
      </p>
      <p className="text-center text-xl font-bold">{questionText(game.question)}</p>
      {game.myVote ? (
        <Card className="animate-pop items-center p-6 text-center">
          <p className="text-2xl font-black">✅ Vote secret enregistré</p>
          <p className="text-muted-foreground">Regarde la télé !</p>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {view.players.map((p) => (
            <Button key={p.id} variant="outline" className="h-24 flex-col gap-1 rounded-2xl text-base" onClick={() => send("game:vote", { round: game.round, targetId: p.id })}>
              <span className="text-3xl">{p.avatar}</span>
              <span className="max-w-full truncate">{p.pseudo}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function Outcome({ view, game }: { view: RoomView; game: GameView }) {
  if (game.phase === "podium") {
    const place = game.scores.filter((s) => s.points > (game.scores.find((x) => x.playerId === view.me)?.points ?? 0)).length + 1;
    return (
      <Card className="animate-pop items-center p-6 text-center">
        <p className="text-6xl">{["🥇", "🥈", "🥉"][place - 1] ?? "🎉"}</p>
        <p className="text-2xl font-black">Partie terminée !</p>
        <p>Tu finis {place === 1 ? "1er" : `${place}e`}.</p>
      </Card>
    );
  }
  const won = !!game.myVote && game.winners.includes(game.myVote);
  const names = game.results.filter((r) => game.winners.includes(r.playerId)).map((r) => r.pseudo);
  return (
    <Card className="animate-pop items-center p-6 text-center">
      <p className="text-5xl">{won ? "🎯" : "🙃"}</p>
      <p className="text-2xl font-black">{won ? "+1 point !" : "Pas de point"}</p>
      <p>{names.length ? `La majorité : ${names.join(" et ")}` : "Pas de majorité cette fois."}</p>
    </Card>
  );
}

export function GameTab({ view, send }: { view: RoomView; send: Send }) {
  const game = view.game;
  const enough = view.players.filter((p) => p.connected).length >= MIN_PLAYERS_TO_PLAY;
  const startButton = (label: string) => (
    <>
      <Button size="lg" className="glow h-16 text-xl font-bold" disabled={!enough} onClick={() => send("game:start", {})}>
        {label}
      </Button>
      {!enough && <p className="text-center text-muted-foreground">Il faut au moins {MIN_PLAYERS_TO_PLAY} joueurs.</p>}
    </>
  );

  if (!game) {
    return (
      <div className="flex flex-col gap-4">
        <Card className="p-5 text-center">
          <p className="text-2xl font-black">Qui est le plus susceptible de…</p>
          <p className="text-muted-foreground">{ROUNDS_PER_GAME} manches, vote secret. 1 point si tu votes comme la majorité.</p>
        </Card>
        {view.isHost ? startButton("Lancer le jeu") : <p className="text-center text-muted-foreground">En attente de l’hôte…</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {game.phase === "question" ? <Question key={game.round} view={view} game={game} send={send} /> : <Outcome view={view} game={game} />}
      {view.isHost && (
        <div className="mt-4 flex flex-col gap-2 border-t pt-4">
          {game.phase === "podium" && startButton("Rejouer")}
          {game.phase !== "podium" && (
            <Button variant="outline" onClick={() => send("game:next", {})}>
              {game.phase === "question" ? "Révéler maintenant" : "Continuer"}
            </Button>
          )}
          <ConfirmButton onConfirm={() => void send("game:stop", {})}>{game.phase === "podium" ? "Fermer le podium" : "Arrêter le jeu"}</ConfirmButton>
        </div>
      )}
    </div>
  );
}
