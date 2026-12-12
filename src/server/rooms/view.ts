import type { GameView, RoomView, TrackView } from "@/shared/types";
import { countVotes } from "./game";
import { sortQueue, trackScore } from "./music";
import type { Room, Track } from "./types";

function trackView(track: Track, me: string | null): TrackView {
  const votes = [...track.votes.values()];
  return {
    id: track.id,
    videoId: track.videoId,
    title: track.title,
    thumbnail: track.thumbnail,
    addedBy: track.addedBy,
    addedByName: track.addedByName,
    score: trackScore(track),
    up: votes.filter((v) => v === 1).length,
    down: votes.filter((v) => v === -1).length,
    myVote: (me && track.votes.get(me)) || 0,
  };
}

function gameView(room: Room, me: string | null, now: number): GameView | null {
  const game = room.game;
  if (!game) return null;
  const players = [...room.players.values()];
  const counts = countVotes(game.votes);
  const revealed = game.phase !== "question";
  return {
    phase: game.phase,
    round: game.round,
    totalRounds: game.totalRounds,
    question: game.questions[game.round - 1] ?? "",
    remainingMs: Math.max(0, game.deadline - now),
    voted: [...game.votes.keys()],
    myVote: (me && game.votes.get(me)) || null,
    results: revealed
      ? players
          .filter((p) => counts.has(p.id))
          .map((p) => ({
            playerId: p.id,
            pseudo: p.pseudo,
            avatar: p.avatar,
            votes: counts.get(p.id)!,
            voters: [...game.votes].filter(([, t]) => t === p.id).map(([v]) => room.players.get(v)?.avatar ?? "❔"),
          }))
          .sort((a, b) => b.votes - a.votes)
      : [],
    winners: revealed ? game.winners : [],
    scores: players
      .map((p) => ({ playerId: p.id, pseudo: p.pseudo, avatar: p.avatar, points: game.scores.get(p.id) ?? 0 }))
      .sort((a, b) => b.points - a.points),
  };
}

export function roomView(room: Room, me: string | null, isHost: boolean, now: number): RoomView {
  return {
    code: room.code,
    me,
    isHost,
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      pseudo: p.pseudo,
      avatar: p.avatar,
      score: p.score,
      connected: p.connections > 0,
      isHost: p.id === room.hostPlayerId,
    })),
    current: room.current ? trackView(room.current, me) : null,
    queue: sortQueue(room.queue).map((t) => trackView(t, me)),
    game: gameView(room, me, now),
  };
}
