export interface Player {
  id: string;
  token: string;
  pseudo: string;
  avatar: string;
  score: number;
  /** Nombre de connexions ouvertes (plusieurs onglets possibles). */
  connections: number;
  disconnectedAt: number | null;
}

export interface Track {
  id: string;
  videoId: string;
  title: string;
  thumbnail: string;
  addedBy: string;
  addedByName: string;
  order: number;
  votes: Map<string, 1 | -1>;
}

export interface Game {
  phase: "question" | "reveal" | "podium";
  round: number;
  totalRounds: number;
  questions: string[];
  deadline: number;
  votes: Map<string, string>;
  winners: string[];
  scores: Map<string, number>;
}

export interface Room {
  code: string;
  hostKey: string;
  hostPlayerId: string | null;
  players: Map<string, Player>;
  current: Track | null;
  queue: Track[];
  trackSeq: number;
  game: Game | null;
  lastActivity: number;
}

/** Erreur dont le message peut être montré au joueur. */
export class RoomError extends Error {}
