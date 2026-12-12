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

export interface GameView {
  phase: "question" | "reveal" | "podium";
  round: number;
  totalRounds: number;
  question: string;
  /** Temps restant au moment de l'envoi (évite de dépendre de l'horloge du client). */
  remainingMs: number;
  voted: string[];
  myVote: string | null;
  results: { playerId: string; pseudo: string; avatar: string; votes: number; voters: string[] }[];
  winners: string[];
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
