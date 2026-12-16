export const MAX_PLAYERS = 20;
export const CODE_LENGTH = 4;
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const PSEUDO_MAX = 16;
export const MAX_PENDING_TRACKS = 3;
export const MIN_PLAYERS_TO_PLAY = 3;
export const VOTE_DURATION_MS = 30_000;
export const WRITE_DURATION_MS = 60_000;
export const DRAW_DURATION_MS = 80_000;
export const IMPOSTOR_DURATION_MS = 120_000;
export const MIN_PLAYERS_FOR_TEAMS = 4;
export const PERFORM_DURATION_MS = 90_000;
export const TAP_DURATION_MS = 10_000;
export const TAPS_PER_SECOND_MAX = 15;
export const BOMB_MIN_MS = 15_000;
export const BOMB_MAX_MS = 45_000;
export const REVEAL_DURATION_MS = 10_000;
export const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
export const HOST_GRACE_MS = 2 * 60 * 1000;

export const AVATARS = [
  "🦊", "🐼", "🐸", "🐙", "🦄", "🐵", "🐯", "🐰", "🐧", "🦁",
  "🐨", "🐷", "🦉", "🦖", "🐝", "🦋", "🐢", "🦈", "👻", "🤖",
  "👽", "🎃", "🍕", "🌵",
] as const;
export type Avatar = (typeof AVATARS)[number];
