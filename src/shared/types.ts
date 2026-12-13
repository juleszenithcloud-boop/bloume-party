import type { GameType } from "./games";

/** Vues envoyées par le serveur : aucun secret, aucun vote des autres avant la révélation. */
export interface PlayerView {
  id: string;
  pseudo: string;
  avatar: string;
  score: number;
  connected: boolean;
  isHost: boolean;
}

export interface TrackView {
  id: string;
  videoId: string;
  title: string;
  thumbnail: string;
  addedBy: string;
  addedByName: string;
  score: number;
  up: number;
  down: number;
  myVote: 1 | -1 | 0;
}

export interface Choice {
  id: string;
  label: string;
  avatar?: string;
}

export interface Result extends Choice {
  /** Avatars de ceux qui ont choisi cette ligne. */
  voters: string[];
  detail?: string;
  win: boolean;
}

export interface GameView {
  type: GameType;
  adult: boolean;
  phase: "question" | "vote" | "reveal" | "podium";
  round: number;
  totalRounds: number;
  prompt: string;
  /** Temps restant au moment de l’envoi (évite de dépendre de l’horloge du client). */
  remainingMs: number;
  answered: string[];
  myAnswer: string | null;
  choices: Choice[];
  results: Result[];
  solution: string | null;
  secret: string | null;
  strokes: number[][];
  go: boolean;
  /** Mode duel : scores des deux équipes. */
  teams: number[] | null;
  myTeam: 0 | 1 | null;
  teamOf: Record<string, 0 | 1>;
  clip: { videoId: string; start: number } | null;
  myGain: number;
  multiplier: number;
  holder: string | null;
  gage: { pseudo: string; avatar: string; text: string } | null;
  scores: { playerId: string; pseudo: string; avatar: string; points: number }[];
}

export interface RoomView {
  code: string;
  me: string | null;
  isHost: boolean;
  players: PlayerView[];
  current: TrackView | null;
  queue: TrackView[];
  game: GameView | null;
}
