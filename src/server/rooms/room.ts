import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { CODE_ALPHABET, CODE_LENGTH, HOST_GRACE_MS, MAX_PLAYERS, ROOM_TTL_MS } from "@/shared/constants";
import { RoomError, type Player, type Room } from "./types";

export function generateCode(isTaken: (code: string) => boolean): string {
  let code: string;
  do {
    code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  } while (isTaken(code));
  return code;
}

export function createRoom(code: string, now: number): Room {
  return {
    code,
    hostKey: randomBytes(24).toString("base64url"),
    hostPlayerId: null,
    players: new Map(),
    current: null,
    queue: [],
    trackSeq: 0,
    game: null,
    lastActivity: now,
  };
}

const normalize = (s: string) => s.normalize("NFKC").toLocaleLowerCase("fr");

export function addPlayer(room: Room, pseudo: string, avatar: string): Player {
  if (room.players.size >= MAX_PLAYERS) throw new RoomError(`Le salon est plein (${MAX_PLAYERS} joueurs).`);
  if ([...room.players.values()].some((p) => normalize(p.pseudo) === normalize(pseudo))) {
    throw new RoomError("Ce pseudo est déjà pris.");
  }
  const player: Player = {
    id: randomUUID(),
    token: randomBytes(24).toString("base64url"),
    pseudo,
    avatar,
    score: 0,
    connections: 0,
    disconnectedAt: null,
  };
  room.players.set(player.id, player);
  return player;
}

/** Retire un joueur, ses titres en attente, ses votes et ses points de la partie en cours. */
export function removePlayer(room: Room, playerId: string): void {
  if (!room.players.delete(playerId)) return;
  room.queue = room.queue.filter((t) => t.addedBy !== playerId);
  for (const track of room.queue) track.votes.delete(playerId);
  const game = room.game;
  if (game) {
    game.scores.delete(playerId);
    if (game.phase === "question") {
      game.votes.delete(playerId);
      for (const [voter, target] of game.votes) if (target === playerId) game.votes.delete(voter);
    }
    game.winners = game.winners.filter((id) => id !== playerId);
  }
  if (room.hostPlayerId === playerId) room.hostPlayerId = null;
}

/** Passe les commandes au plus ancien joueur connecté (ordre d'arrivée). */
export function transferHost(room: Room, excludeId: string): void {
  const next = [...room.players.values()].find((p) => p.id !== excludeId && p.connections > 0);
  room.hostPlayerId = next?.id ?? null;
}

/** L'hôte absent depuis trop longtemps cède sa place. Renvoie true si l'état a changé. */
export function expireHost(room: Room, now: number): boolean {
  const host = room.hostPlayerId ? room.players.get(room.hostPlayerId) : undefined;
  if (!host || host.disconnectedAt === null || now - host.disconnectedAt < HOST_GRACE_MS) return false;
  if (![...room.players.values()].some((p) => p.connections > 0)) return false;
  transferHost(room, host.id);
  return true;
}

export const isExpired = (room: Room, now: number) => now - room.lastActivity >= ROOM_TTL_MS;
