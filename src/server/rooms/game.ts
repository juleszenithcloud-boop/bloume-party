import { MIN_PLAYERS_TO_PLAY, REVEAL_DURATION_MS, ROUNDS_PER_GAME, VOTE_DURATION_MS } from "@/shared/constants";
import { RoomError, type Game, type Room } from "./types";

export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

const connected = (room: Room) => [...room.players.values()].filter((p) => p.connections > 0);

export function startGame(room: Room, allQuestions: readonly string[], now: number): void {
  if (room.game && room.game.phase !== "podium") throw new RoomError("Une partie est déjà en cours.");
  if (connected(room).length < MIN_PLAYERS_TO_PLAY) {
    throw new RoomError(`Il faut au moins ${MIN_PLAYERS_TO_PLAY} joueurs connectés.`);
  }
  const questions = shuffle(allQuestions).slice(0, ROUNDS_PER_GAME);
  room.game = {
    phase: "question",
    round: 1,
    totalRounds: questions.length,
    questions,
    deadline: now + VOTE_DURATION_MS,
    votes: new Map(),
    winners: [],
    scores: new Map(),
  };
}

export function vote(room: Room, voterId: string, round: number, targetId: string, now: number): void {
  const game = room.game;
  if (!game || game.phase !== "question" || game.round !== round || now > game.deadline) {
    throw new RoomError("Le vote est terminé.");
  }
  if (!room.players.has(voterId) || !room.players.has(targetId)) throw new RoomError("Joueur inconnu.");
  if (game.votes.has(voterId)) throw new RoomError("Tu as déjà voté.");
  game.votes.set(voterId, targetId);
}

/** Vrai quand tous les joueurs connectés ont voté : les absents ne bloquent pas la manche. */
export function everyoneVoted(room: Room): boolean {
  const game = room.game;
  if (!game || game.phase !== "question") return false;
  const present = connected(room);
  return present.length > 0 && present.every((p) => game.votes.has(p.id));
}

export function countVotes(votes: Game["votes"]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const target of votes.values()) counts.set(target, (counts.get(target) ?? 0) + 1);
  return counts;
}

/** Les plus désignés. Il faut au moins 2 voix ; en cas d'égalité, tous les ex æquo comptent. */
export function majority(votes: Game["votes"]): string[] {
  const counts = countVotes(votes);
  const top = Math.max(0, ...counts.values());
  if (top < 2) return [];
  return [...counts].filter(([, n]) => n === top).map(([id]) => id);
}

export function reveal(room: Room, now: number): void {
  const game = room.game;
  if (!game || game.phase !== "question") return;
  game.winners = majority(game.votes);
  for (const [voterId, targetId] of game.votes) {
    const player = room.players.get(voterId);
    if (!player || !game.winners.includes(targetId)) continue;
    player.score += 1;
    game.scores.set(voterId, (game.scores.get(voterId) ?? 0) + 1);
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
  game.votes = new Map();
  game.winners = [];
  game.deadline = now + VOTE_DURATION_MS;
}

/** Fait avancer la partie si une échéance est atteinte. Renvoie true si l'état a changé. */
export function tick(room: Room, now: number): boolean {
  const game = room.game;
  if (!game || game.phase === "podium") return false;
  if (game.phase === "question" && (now >= game.deadline || everyoneVoted(room))) reveal(room, now);
  else if (game.phase === "reveal" && now >= game.deadline) nextRound(room, now);
  else return false;
  return true;
}
