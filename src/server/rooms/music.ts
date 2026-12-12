import { randomUUID } from "node:crypto";
import { MAX_PENDING_TRACKS } from "@/shared/constants";
import { RoomError, type Room, type Track } from "./types";

export interface VideoInfo {
  videoId: string;
  title: string;
  thumbnail: string;
}

export const trackScore = (t: Track) => [...t.votes.values()].reduce<number>((sum, v) => sum + v, 0);

/** Score décroissant, puis ancienneté. */
export function sortQueue(queue: Track[]): Track[] {
  return [...queue].sort((a, b) => trackScore(b) - trackScore(a) || a.order - b.order);
}

export function assertCanAdd(room: Room, playerId: string, videoId: string): void {
  if (room.current?.videoId === videoId || room.queue.some((t) => t.videoId === videoId)) {
    throw new RoomError("Ce titre est déjà dans la file.");
  }
  if (room.queue.filter((t) => t.addedBy === playerId).length >= MAX_PENDING_TRACKS) {
    throw new RoomError(`Tu as déjà ${MAX_PENDING_TRACKS} titres en attente.`);
  }
}

export function addTrack(room: Room, playerId: string, video: VideoInfo): Track {
  const player = room.players.get(playerId);
  if (!player) throw new RoomError("Joueur inconnu.");
  assertCanAdd(room, playerId, video.videoId);
  const track: Track = {
    ...video,
    id: randomUUID(),
    addedBy: playerId,
    addedByName: player.pseudo,
    order: room.trackSeq++,
    votes: new Map(),
  };
  room.queue.push(track);
  if (!room.current) playNext(room);
  return track;
}

/** Un vote par joueur et par titre : revoter remplace, 0 retire le vote. */
export function voteTrack(room: Room, playerId: string, trackId: string, value: 1 | -1 | 0): void {
  const track = room.queue.find((t) => t.id === trackId);
  if (!track) throw new RoomError("Ce titre n'est plus dans la file.");
  if (value === 0) track.votes.delete(playerId);
  else track.votes.set(playerId, value);
}

export function playNext(room: Room): void {
  const [next, ...rest] = sortQueue(room.queue);
  room.current = next ?? null;
  room.queue = rest;
}

/** Passe le titre en cours, seulement si c'est bien celui visé (évite les doubles sauts). */
export function finishTrack(room: Room, trackId: string): boolean {
  if (room.current?.id !== trackId) return false;
  playNext(room);
  return true;
}
