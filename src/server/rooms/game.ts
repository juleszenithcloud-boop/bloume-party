import { randomUUID } from "node:crypto";
import { MIN_PLAYERS_TO_PLAY, REVEAL_DURATION_MS, VOTE_DURATION_MS, WRITE_DURATION_MS } from "@/shared/constants";
import { ANSWER_MAX, GAMES, type GameType } from "@/shared/games";
import { drawPrompts } from "./prompts";
import { RoomError, type Game, type Prompt, type Room } from "./types";

export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

const connected = (room: Room) => [...room.players.values()].filter((p) => p.connections > 0);
const duration = (type: GameType) => (type === "punchline" ? WRITE_DURATION_MS : VOTE_DURATION_MS);

export function startGame(
  room: Room,
  type: GameType,
  adult: boolean,
  now: number,
  prompts: Prompt[] = drawPrompts(type, adult && GAMES[type].adult, GAMES[type].rounds, shuffle),
): void {
  if (room.game && room.game.phase !== "podium") throw new RoomError("Une partie est déjà en cours.");
  if (connected(room).length < MIN_PLAYERS_TO_PLAY) {
    throw new RoomError(`Il faut au moins ${MIN_PLAYERS_TO_PLAY} joueurs connectés.`);
  }
  room.game = {
    type,
    adult: adult && GAMES[type].adult,
    phase: "question",
    round: 1,
    totalRounds: prompts.length,
    prompts,
    deadline: now + duration(type),
    answers: new Map(),
    entries: [],
    votes: new Map(),
    winners: [],
    gains: new Map(),
    scores: new Map(),
  };
}

/** Vérifie une réponse selon le jeu et renvoie sa forme enregistrée. */
function parseAnswer(room: Room, game: Game, value: string): string {
  const prompt = game.prompts[game.round - 1]!;
  switch (game.type) {
    case "susceptible":
      if (!room.players.has(value)) throw new RoomError("Joueur inconnu.");
      return value;
    case "estimation": {
      const text = value.replace(/\s/g, "").replace(",", ".");
      if (!/^-?\d{1,12}(\.\d+)?$/.test(text)) throw new RoomError("Entre un nombre.");
      return String(Number(text));
    }
    case "punchline": {
      const text = value.replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim().slice(0, ANSWER_MAX);
      if (!text) throw new RoomError("Écris quelque chose !");
      return text;
    }
    default: {
      if (!prompt.options?.some((_, i) => String(i) === value)) throw new RoomError("Réponse invalide.");
      return value;
    }
  }
}

/** Réponse d'un joueur : un choix, un nombre, un texte, ou le vote pour une réplique. */
export function answer(room: Room, playerId: string, round: number, value: string, now: number): void {
  const game = room.game;
  const open = game && (game.phase === "question" || game.phase === "vote");
  if (!game || !open || game.round !== round || now > game.deadline) throw new RoomError("Trop tard pour répondre.");
  if (!room.players.has(playerId)) throw new RoomError("Joueur inconnu.");
  if (game.phase === "vote") {
    const entry = game.entries.find((e) => e.id === value);
    if (!entry) throw new RoomError("Réplique inconnue.");
    if (entry.authorId === playerId) throw new RoomError("Pas pour la tienne !");
    if (game.votes.has(playerId)) throw new RoomError("Tu as déjà voté.");
    game.votes.set(playerId, entry.id);
    return;
  }
  if (game.answers.has(playerId)) throw new RoomError("Tu as déjà répondu.");
  game.answers.set(playerId, parseAnswer(room, game, value));
}

/** Vrai quand plus aucun joueur connecté n'a à répondre : les absents ne bloquent pas. */
export function everyoneDone(room: Room): boolean {
  const game = room.game;
  if (!game) return false;
  const present = connected(room);
  if (present.length === 0) return false;
  if (game.phase === "question") return present.every((p) => game.answers.has(p.id));
  if (game.phase === "vote") {
    return present.every((p) => game.votes.has(p.id) || !game.entries.some((e) => e.authorId !== p.id));
  }
  return false;
}

export function countValues(values: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

/** Les choix les plus fréquents. Il faut au moins 2 voix ; les ex æquo comptent tous. */
export function majority(answers: Map<string, string>): string[] {
  const counts = countValues(answers.values());
  const top = Math.max(0, ...counts.values());
  if (top < 2) return [];
  return [...counts].filter(([, n]) => n === top).map(([value]) => value);
}

/** Les joueurs au plus près du nombre à deviner. */
export function closest(answers: Map<string, string>, target: number): string[] {
  const distance = (value: string) => Math.abs(Number(value) - target);
  const best = Math.min(...[...answers.values()].map(distance));
  return [...answers].filter(([, value]) => distance(value) === best).map(([id]) => id);
}

/** Calcule les bons choix (`winners`) et les points de la manche (`gains`). */
function score(game: Game): void {
  const prompt = game.prompts[game.round - 1]!;
  const give = (playerId: string, points = 1) => game.gains.set(playerId, (game.gains.get(playerId) ?? 0) + points);
  const whoChose = (values: string[]) => [...game.answers].filter(([, v]) => values.includes(v)).map(([id]) => id);

  switch (game.type) {
    case "susceptible":
    case "prefer":
      game.winners = majority(game.answers);
      whoChose(game.winners).forEach((id) => give(id));
      break;
    case "quiz":
    case "vraifaux":
      game.winners = [String(prompt.correct)];
      whoChose(game.winners).forEach((id) => give(id));
      break;
    case "jamais":
      game.winners = ["0"];
      whoChose(game.winners).forEach((id) => give(id));
      break;
    case "estimation":
      game.winners = closest(game.answers, prompt.target!);
      game.winners.forEach((id) => give(id));
      break;
    case "punchline": {
      const counts = countValues(game.votes.values());
      const top = Math.max(0, ...counts.values());
      game.winners = game.entries.filter((e) => top > 0 && counts.get(e.id) === top).map((e) => e.id);
      for (const entry of game.entries) {
        const votes = counts.get(entry.id) ?? 0;
        if (votes) give(entry.authorId, votes);
      }
      break;
    }
  }
}

/** Passe à la suite : des réponses au vote (répliques), puis à la révélation. */
export function advance(room: Room, now: number): void {
  const game = room.game;
  if (!game) return;
  if (game.phase === "question" && game.type === "punchline" && game.answers.size >= 2) {
    game.entries = shuffle([...game.answers].map(([authorId, text]) => ({ id: randomUUID(), authorId, text })));
    game.phase = "vote";
    game.deadline = now + VOTE_DURATION_MS;
    return;
  }
  if (game.phase !== "question" && game.phase !== "vote") return;
  score(game);
  for (const [playerId, points] of game.gains) {
    const player = room.players.get(playerId);
    if (!player) continue;
    player.score += points;
    game.scores.set(playerId, (game.scores.get(playerId) ?? 0) + points);
  }
  game.phase = "reveal";
  game.deadline = now + REVEAL_DURATION_MS;
}

export function nextRound(room: Room, now: number): void {
  const game = room.game;
  if (!game || game.phase !== "reveal") return;
  if (game.round >= game.totalRounds) {
    game.phase = "podium";
    return;
  }
  game.round += 1;
  game.phase = "question";
  game.answers = new Map();
  game.entries = [];
  game.votes = new Map();
  game.winners = [];
  game.gains = new Map();
  game.deadline = now + duration(game.type);
}

/** Fait avancer la partie si une échéance est atteinte. Renvoie true si l'état a changé. */
export function tick(room: Room, now: number): boolean {
  const game = room.game;
  if (!game || game.phase === "podium") return false;
  if (game.phase === "reveal") {
    if (now < game.deadline) return false;
    nextRound(room, now);
  } else {
    if (now < game.deadline && !everyoneDone(room)) return false;
    advance(room, now);
  }
  return true;
}

/** Retire de la partie tout ce qui concerne un joueur parti. */
export function forgetPlayer(game: Game, playerId: string): void {
  game.scores.delete(playerId);
  game.gains.delete(playerId);
  game.answers.delete(playerId);
  if (game.type === "susceptible" && game.phase === "question") {
    for (const [voter, target] of game.answers) if (target === playerId) game.answers.delete(voter);
  }
  const gone = new Set(game.entries.filter((e) => e.authorId === playerId).map((e) => e.id));
  game.entries = game.entries.filter((e) => !gone.has(e.id));
  game.votes.delete(playerId);
  for (const [voter, entry] of game.votes) if (gone.has(entry)) game.votes.delete(voter);
}
