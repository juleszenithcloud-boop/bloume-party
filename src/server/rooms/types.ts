import type { GameType } from "@/shared/games";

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

export interface Prompt {
  text: string;
  options?: string[];
  /** Index de la bonne réponse (quiz, vrai ou faux). */
  correct?: number;
  /** Nombre à deviner. */
  target?: number;
  /** Mot caché (dessin, imposteur) et mot différent donné à l'imposteur. */
  secret?: string;
  /** Extrait YouTube du blind test. */
  clip?: { videoId: string; start: number };
  decoy?: string;
}

export interface Game {
  type: GameType;
  adult: boolean;
  phase: "question" | "vote" | "reveal" | "podium";
  round: number;
  totalRounds: number;
  prompts: Prompt[];
  deadline: number;
  /** Réponse de chaque joueur : identifiant de joueur, index, nombre ou texte. */
  answers: Map<string, string>;
  /** Répliques anonymes soumises au vote. */
  entries: { id: string; authorId: string; text: string }[];
  votes: Map<string, string>;
  winners: string[];
  gains: Map<string, number>;
  scores: Map<string, number>;
  /** Points multipliés pendant les manches bonus. */
  multiplier: number;
  /** Traits du dessin en cours. */
  strokes: number[][];
  /** Mode duel : équipe (0 ou 1) de chaque joueur. */
  teams: Map<string, 0 | 1> | null;
  /** Réflexe : instant du feu vert, et s’il est passé. */
  goAt: number;
  go: boolean;
  /** Joueur qui tient la bombe, qui dessine, ou imposteur. */
  holder: string | null;
  /** Gage du dernier, tiré au podium. */
  gage: { playerId: string; text: string } | null;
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
