"use client";

import { E } from "@/components/E";
import { useEffect, useRef, useState } from "react";
import { ConfirmButton } from "@/components/common";
import { GamePicker } from "@/components/GamePicker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCountdown, type Send } from "@/lib/client";
import { Drawing } from "@/components/Drawing";
import { Teams, TEAMS } from "@/components/Teams";
import { cn } from "@/lib/utils";
import { GAME_COLORS } from "@/shared/colors";
import { ANSWER_MAX, BAC_CATEGORIES, GAMES, isGuessing } from "@/shared/games";
import type { GameView, RoomView } from "@/shared/types";

function Answer({ game, send }: { game: GameView; send: Send }) {
  const [text, setText] = useState("");
  const guessing = isGuessing(game.type);
  const answer = async (value: string) => {
    await send("game:answer", { round: game.round, value });
    if (guessing) setText("");
  };

  if (game.myAnswer) {
    return (
      <Card className="animate-pop items-center p-6 text-center">
        <p className="text-2xl font-black"><E>✅ C’est enregistré</E></p>
        <p className="text-muted-foreground">Regarde la télé !</p>
      </Card>
    );
  }
  const writing = game.phase === "question" && (game.type === "punchline" || game.type === "menteur" || game.type === "auteur" || game.type === "estimation" || guessing);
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
          placeholder={number ? "Ton nombre" : guessing ? "C’est quoi ?" : game.type === "menteur" ? "Ton mensonge" : game.type === "auteur" ? "Ta réponse" : "Ta réplique"}
          className="h-16 text-center text-xl md:text-xl"
        />
        <Button size="lg" type="submit" disabled={!text.trim()}>Envoyer</Button>
      </form>
    );
  }
  if (game.choices.length === 0) return <p className="text-center text-muted-foreground">{game.type === "actionverite" ? (game.phase === "vote" ? "À toi de jouer !" : "Ce n’est pas ton tour, regarde la télé.") : "Patiente, les autres votent…"}</p>;
  const people = game.type === "susceptible" || game.type === "imposteur";
  return (
    <div className={cn("grid gap-3", people && "grid-cols-2")}>
      {game.choices.map((c) => (
        <Button
          key={c.id}
          variant="outline"
          className={cn("h-auto min-h-20 rounded-2xl text-lg whitespace-normal", people && "flex-col gap-1 text-base")}
          onClick={() => answer(c.id)}
        >
          {c.avatar && <span className="text-3xl"><E>{c.avatar}</E></span>}
          <span className="max-w-full break-words"><E>{c.label}</E></span>
        </Button>
      ))}
    </div>
  );
}

/** Le dessinateur trace au doigt ; les traits partent par paquets. */
function DrawPad({ game, send }: { game: GameView; send: Send }) {
  const [strokes, setStrokes] = useState<number[][]>(game.strokes);
  const current = useRef<number[] | null>(null);
  const queue = useRef<number[][]>([]);
  const [, redraw] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      if (queue.current.length) void send("game:draw", { round: game.round, strokes: queue.current.splice(0, 30) });
    }, 400);
    return () => clearInterval(timer);
  }, [game.round, send]);

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top].map((v, i) => Math.round(Math.min(1, Math.max(0, v / (i ? box.height : box.width))) * 1000));
  };
  const finish = () => {
    const stroke = current.current;
    if (!stroke) return;
    current.current = null;
    queue.current.push(stroke);
    setStrokes((list) => [...list, stroke]);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-center text-2xl font-black">Dessine : <span className="text-pink">{game.secret}</span></p>
      <div
        className="aspect-square w-full touch-none rounded-2xl bg-white select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          current.current = point(e);
          redraw((n) => n + 1);
        }}
        onPointerMove={(e) => {
          if (!current.current) return;
          current.current.push(...point(e));
          // Un trait très long est découpé pour s'afficher au fur et à mesure.
          if (current.current.length >= 60) {
            const last = current.current.slice(-2);
            finish();
            current.current = last;
          }
          redraw((n) => n + 1);
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        <Drawing strokes={current.current ? [...strokes, current.current] : strokes} className="size-full" />
      </div>
      <Button
        variant="outline"
        onClick={() => {
          queue.current = [];
          current.current = null;
          setStrokes([]);
          void send("game:draw", { round: game.round, strokes: [], clear: true });
        }}
      >
        Tout effacer
      </Button>
    </div>
  );
}

function Reflex({ game, send }: { game: GameView; send: Send }) {
  const done = !!game.myAnswer;
  return (
    <button
      type="button"
      disabled={done}
      className={cn("h-72 touch-manipulation rounded-3xl text-4xl font-black select-none", done ? "bg-card" : game.go ? "bg-[#30d158] text-black" : "bg-destructive")}
      onPointerDown={() => send("game:answer", { round: game.round, value: "tap" })}
    >
      {done ? (game.myAnswer === "trop tôt" ? "Faux départ !" : `${game.myAnswer} ms`) : game.go ? "TAPE !" : "Attends…"}
    </button>
  );
}

/** Même longueur d'onde : on place un curseur entre les deux extrêmes. */
function Dial({ game, send }: { game: GameView; send: Send }) {
  const [value, setValue] = useState(50);
  const [low = "", high = ""] = game.prompt.split(" ↔ ");
  if (game.secret) {
    return <p className="rounded-2xl bg-card p-4 text-center text-lg">La cible est à <span className="block text-5xl font-black text-pink">{game.secret} %</span>Donne un indice à voix haute !</p>;
  }
  if (game.myAnswer) return <p className="text-center text-2xl font-black">Placé à {game.myAnswer} %</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-center text-4xl font-black">{value} %</p>
      <input type="range" min={0} max={100} value={value} onChange={(e) => setValue(Number(e.target.value))} aria-label="Ta position" className="h-11 w-full accent-pink" />
      <div className="flex justify-between gap-3 text-sm font-semibold text-muted-foreground"><span>{low}</span><span className="text-right">{high}</span></div>
      <Button size="lg" onClick={() => send("game:answer", { round: game.round, value: String(value) })}>Valider</Button>
    </div>
  );
}

/** Petit Bac : quatre mots, envoyés d'office à la fin du temps. */
function Bac({ game, send }: { game: GameView; send: Send }) {
  const [words, setWords] = useState(() => BAC_CATEGORIES.map(() => ""));
  const seconds = useCountdown(game.remainingMs);
  const sent = useRef(false);
  const submit = () => {
    if (sent.current) return;
    sent.current = true;
    void send("game:answer", { round: game.round, value: words.map((w) => w.replaceAll("|", " ")).join("|") }).then((ok) => {
      sent.current = ok;
    });
  };
  useEffect(() => {
    if (seconds === 2 && !game.myAnswer) submit();
  });
  if (game.myAnswer) return <p className="text-center text-2xl font-black">C’est envoyé !</p>;
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {BAC_CATEGORIES.map((category, i) => (
        <label key={category} className="flex flex-col gap-1 font-semibold">
          {category}
          <Input value={words[i]} maxLength={30} autoComplete="off" onChange={(e) => setWords(words.map((w, j) => (j === i ? e.target.value : w)))} className="h-12 text-lg" />
        </label>
      ))}
      <Button size="lg" type="submit">Stop, j’envoie !</Button>
    </form>
  );
}

/** La bombe : seul celui qui la tient peut la passer. */
function Bomb({ view, game, send }: { view: RoomView; game: GameView; send: Send }) {
  const holder = view.players.find((p) => p.id === game.holder);
  if (game.holder !== view.me) {
    return <p className="text-center text-xl"><E>{`${holder?.avatar} ${holder?.pseudo} a la bombe… 😰`}</E></p>;
  }
  return (
    <Button size="lg" className="h-48 animate-pulse rounded-3xl bg-destructive text-3xl font-black whitespace-normal" onClick={() => send("game:answer", { round: game.round, value: "pass" })}>
      <E>💣 Dis un mot, puis PASSE !</E>
    </Button>
  );
}

/** Tape frénétique : les tapes sont envoyées par paquets pour ne pas saturer le serveur. */
function Tapper({ game, send }: { game: GameView; send: Send }) {
  const [count, setCount] = useState(0);
  const pending = useRef(0);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!pending.current) return;
      void send("game:answer", { round: game.round, value: String(pending.current) });
      pending.current = 0;
    }, 500);
    return () => clearInterval(timer);
  }, [game.round, send]);
  return (
    <button
      type="button"
      className="h-72 touch-manipulation rounded-full bg-primary text-6xl font-black select-none active:scale-95"
      onPointerDown={() => {
        pending.current += 1;
        setCount((c) => c + 1);
      }}
    >
      <E>👆</E> {count}
    </button>
  );
}

/** Mot interdit : seul l'orateur voit le mot et ce qu'il ne doit pas dire. */
function Taboo({ secret }: { secret: string | null }) {
  const [word, forbidden = ""] = (secret ?? "").split("|");
  return (
    <Card className="items-center p-5 text-center">
      <p>Fais deviner :</p>
      <p className="text-4xl font-black text-pink">{word}</p>
      <p>Sans dire :</p>
      <p className="text-xl font-bold line-through">{forbidden}</p>
    </Card>
  );
}

function Question({ view, game, send }: { view: RoomView; game: GameView; send: Send }) {
  const seconds = useCountdown(game.remainingMs);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-center text-sm font-semibold text-muted-foreground">
        Manche {game.round}/{game.totalRounds}{game.type !== "bombe" && game.type !== "reflexe" && ` · ${seconds} s`}
      </p>
      <p style={{ backgroundImage: GAME_COLORS[game.type] }} className="tile rise rounded-3xl p-5 text-center text-2xl font-black text-balance"><E>{game.prompt}</E></p>
      {game.phase === "vote" && <p className="text-center font-semibold text-pink">{game.type === "menteur" ? "Trouve la vérité !" : game.type === "auteur" ? "Qui a écrit ça ?" : game.type === "actionverite" ? "C’est réussi ?" : "Vote pour la meilleure !"}</p>}
      {game.multiplier > 1 && <p className="animate-pop text-center text-2xl font-black text-pink"><E>⚡</E> Points ×{game.multiplier} !</p>}
      {game.type === "imposteur" && <p className="rounded-2xl bg-card p-4 text-center text-lg">Ton mot secret : <span className="block text-3xl font-black text-pink">{game.secret}</span></p>}
      {game.type === "tabou" && game.holder === view.me ? <Taboo secret={game.secret} /> : game.type === "dessin" && game.holder === view.me ? <DrawPad game={game} send={send} /> : game.type === "petitbac" ? <Bac game={game} send={send} /> : game.type === "onde" ? <Dial game={game} send={send} /> : game.type === "reflexe" ? <Reflex game={game} send={send} /> : game.type === "bombe" ? <Bomb view={view} game={game} send={send} /> : game.type === "tape" ? <Tapper game={game} send={send} /> : <Answer game={game} send={send} />}
    </div>
  );
}

function Outcome({ view, game }: { view: RoomView; game: GameView }) {
  if (game.phase === "podium") {
    const mine = game.scores.find((x) => x.playerId === view.me)?.points ?? 0;
    const place = game.scores.filter((s) => s.points > mine).length + 1;
    return (
      <Card className="animate-pop items-center p-6 text-center">
        <p className="text-6xl"><E>{["🥇", "🥈", "🥉"][place - 1] ?? "🎉"}</E></p>
        <p className="text-2xl font-black">Partie terminée !</p>
        <p>Tu finis {place === 1 ? "1er" : `${place}e`}.</p>
        {game.gage && <p className="font-bold text-pink">Gage pour {game.gage.pseudo} : <E>{game.gage.text}</E></p>}
      </Card>
    );
  }
  return (
    <Card className="animate-pop items-center p-6 text-center">
      <p className="text-5xl"><E>{game.myGain ? "🎯" : "🙃"}</E></p>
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
        <p className="text-2xl font-black"><E>🎲</E> {Object.keys(GAMES).length} jeux disponibles</p>
        <p className="text-muted-foreground">L’hôte choisit, prépare-toi !</p>
      </div>
    );
  }

  const open = game.phase === "question" || game.phase === "vote";
  return (
    <div className="flex flex-col gap-4">
      {game.myTeam !== null && <p className="text-center font-bold"><E>{TEAMS[game.myTeam][0]}</E> Tu es dans l’{TEAMS[game.myTeam][1].toLowerCase()}</p>}
      <Teams game={game} className="flex-wrap text-sm" />
      {open ? <Question key={`${game.round}-${game.phase}`} view={view} game={game} send={send} /> : <Outcome view={view} game={game} />}
      {view.isHost && (
        <div className="mt-4 flex flex-col gap-2 border-t pt-4">
          {game.phase === "podium" ? (
            <Button size="lg" onClick={() => send("game:start", { type: game.type, adult: game.adult, teams: !!game.teams })}>Rejouer</Button>
          ) : (
            <Button variant="outline" onClick={() => send("game:next", {})}>{open ? "Terminer maintenant" : "Continuer"}</Button>
          )}
          <ConfirmButton onConfirm={() => void send("game:stop", {})}>{game.phase === "podium" ? "Choisir un autre jeu" : "Arrêter le jeu"}</ConfirmButton>
        </div>
      )}
    </div>
  );
}
