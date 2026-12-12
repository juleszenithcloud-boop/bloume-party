"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/common";
import { GamePicker } from "@/components/GamePicker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCountdown, type Send } from "@/lib/client";
import { cn } from "@/lib/utils";
import { ANSWER_MAX, GAMES } from "@/shared/games";
import type { GameView, RoomView } from "@/shared/types";

function Answer({ game, send }: { game: GameView; send: Send }) {
  const [text, setText] = useState("");
  const answer = (value: string) => send("game:answer", { round: game.round, value });

  if (game.myAnswer) {
    return (
      <Card className="animate-pop items-center p-6 text-center">
        <p className="text-2xl font-black">✅ C’est enregistré</p>
        <p className="text-muted-foreground">Regarde la télé !</p>
      </Card>
    );
  }
  const writing = game.phase === "question" && (game.type === "punchline" || game.type === "estimation");
  if (writing) {
    const number = game.type === "estimation";
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void answer(text);
        }}
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          inputMode={number ? "decimal" : "text"}
          maxLength={ANSWER_MAX}
          autoComplete="off"
          aria-label="Ta réponse"
          placeholder={number ? "Ton nombre" : "Ta réplique"}
          className="h-16 text-center text-xl md:text-xl"
        />
        <Button size="lg" type="submit" disabled={!text.trim()}>Envoyer</Button>
      </form>
    );
  }
  if (game.choices.length === 0) return <p className="text-center text-muted-foreground">Patiente, les autres votent…</p>;
  const people = game.type === "susceptible";
  return (
    <div className={cn("grid gap-3", people && "grid-cols-2")}>
      {game.choices.map((c) => (
        <Button
          key={c.id}
          variant="outline"
          className={cn("h-auto min-h-20 rounded-2xl text-lg whitespace-normal", people && "flex-col gap-1 text-base")}
          onClick={() => answer(c.id)}
        >
          {c.avatar && <span className="text-3xl">{c.avatar}</span>}
          <span className="max-w-full break-words">{c.label}</span>
        </Button>
      ))}
    </div>
  );
}

function Question({ game, send }: { game: GameView; send: Send }) {
  const seconds = useCountdown(game.remainingMs);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-center text-sm font-semibold text-muted-foreground">
        Manche {game.round}/{game.totalRounds} · {seconds} s
      </p>
      <p className="text-center text-xl font-bold">{game.prompt}</p>
      {game.phase === "vote" && <p className="text-center font-semibold text-pink">Vote pour la meilleure !</p>}
      <Answer game={game} send={send} />
    </div>
  );
}

function Outcome({ view, game }: { view: RoomView; game: GameView }) {
  if (game.phase === "podium") {
    const mine = game.scores.find((x) => x.playerId === view.me)?.points ?? 0;
    const place = game.scores.filter((s) => s.points > mine).length + 1;
    return (
      <Card className="animate-pop items-center p-6 text-center">
        <p className="text-6xl">{["🥇", "🥈", "🥉"][place - 1] ?? "🎉"}</p>
        <p className="text-2xl font-black">Partie terminée !</p>
        <p>Tu finis {place === 1 ? "1er" : `${place}e`}.</p>
      </Card>
    );
  }
  return (
    <Card className="animate-pop items-center p-6 text-center">
      <p className="text-5xl">{game.myGain ? "🎯" : "🙃"}</p>
      <p className="text-2xl font-black">{game.myGain ? `+${game.myGain} ${game.myGain > 1 ? "points" : "point"} !` : "Pas de point"}</p>
      <p className="text-muted-foreground">Le détail est sur la télé.</p>
    </Card>
  );
}

export function GameTab({ view, send }: { view: RoomView; send: Send }) {
  const game = view.game;

  if (!game) {
    return view.isHost ? (
      <GamePicker view={view} send={send} />
    ) : (
      <div className="flex flex-col gap-3 text-center">
        <p className="text-2xl font-black">🎲 {Object.keys(GAMES).length} jeux disponibles</p>
        <p className="text-muted-foreground">L’hôte choisit, prépare-toi !</p>
      </div>
    );
  }

  const open = game.phase === "question" || game.phase === "vote";
  return (
    <div className="flex flex-col gap-4">
      {open ? <Question key={`${game.round}-${game.phase}`} game={game} send={send} /> : <Outcome view={view} game={game} />}
      {view.isHost && (
        <div className="mt-4 flex flex-col gap-2 border-t pt-4">
          {game.phase === "podium" ? (
            <Button size="lg" onClick={() => send("game:start", { type: game.type, adult: game.adult })}>Rejouer</Button>
          ) : (
            <Button variant="outline" onClick={() => send("game:next", {})}>{open ? "Terminer maintenant" : "Continuer"}</Button>
          )}
          <ConfirmButton onConfirm={() => void send("game:stop", {})}>{game.phase === "podium" ? "Choisir un autre jeu" : "Arrêter le jeu"}</ConfirmButton>
        </div>
      )}
    </div>
  );
}
