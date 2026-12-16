import type { Choice, GameView, Result, RoomView, TrackView } from "@/shared/types";
import { isGuessing } from "@/shared/games";
import { countValues } from "./game";
import { sortQueue, trackScore } from "./music";
import type { Game, Room, Track } from "./types";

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

/** Ce que le joueur peut toucher pendant la manche. */
function choices(room: Room, game: Game, me: string | null): Choice[] {
  if (game.phase === "vote") {
    return game.entries.filter((e) => e.authorId !== me).map((e) => ({ id: e.id, label: e.text }));
  }
  if (game.type === "onde" || game.type === "petitbac" || game.type === "auteur" || game.type === "tabou") return [];
  if (game.type === "actionverite") return me === null || me === game.holder ? [{ id: "0", label: "🔥 Action" }, { id: "1", label: "😇 Vérité" }] : [];
  if (game.type === "susceptible" || game.type === "imposteur") {
    return [...room.players.values()].filter((p) => game.type !== "imposteur" || p.id !== me).map((p) => ({ id: p.id, label: p.pseudo, avatar: p.avatar }));
  }
  return (game.prompts[game.round - 1]?.options ?? []).map((label, i) => ({ id: String(i), label }));
}

/** Détail de la manche, envoyé seulement une fois terminée. */
function results(room: Room, game: Game): Result[] {
  const prompt = game.prompts[game.round - 1]!;
  const avatar = (id: string) => room.players.get(id)?.avatar ?? "❔";
  const name = (id: string) => room.players.get(id)?.pseudo ?? "?";
  const chose = (from: Map<string, string>, value: string) => [...from].filter(([, v]) => v === value).map(([id]) => avatar(id));
  const result = (id: string, label: string, voters: string[], extra?: Partial<Result>): Result => ({
    id,
    label,
    voters,
    win: game.winners.includes(id),
    ...extra,
  });
  const byVoters = (a: Result, b: Result) => b.voters.length - a.voters.length;

  switch (game.type) {
    case "petitbac":
      return [...game.answers]
        .sort(([a], [b]) => (game.gains.get(b) ?? 0) - (game.gains.get(a) ?? 0))
        .map(([id, a]) => result(id, name(id), [], { avatar: avatar(id), detail: a.split("|").map((w) => w || "—").join(" · ") }));
    case "menteur":
      return game.entries
        .map((e) => result(e.id, e.text, chose(game.votes, e.id), { avatar: e.authorId ? avatar(e.authorId) : "✅", detail: e.authorId ? `Mensonge de ${name(e.authorId)}` : "La vérité !" }))
        .sort((a, b) => Number(b.win) - Number(a.win) || b.voters.length - a.voters.length);
    case "reflexe": {
      const time = (v: string) => (v === "trop tôt" ? Infinity : Number(v));
      return [...game.answers]
        .sort(([, a], [, b]) => time(a) - time(b))
        .map(([id, v]) => result(id, name(id), [], { avatar: avatar(id), detail: v === "trop tôt" ? "Faux départ !" : `${v} ms` }));
    }
    case "emoji":
    case "anagramme":
    case "tabou":
    case "dessin":
      return [...game.answers.keys()].map((id, i) => result(id, name(id), [], { avatar: avatar(id), detail: i === 0 ? "Le plus rapide !" : "Trouvé" }));
    case "bombe":
      return game.winners.map((id) => result(id, name(id), [], { avatar: avatar(id), detail: "💥 BOUM !" }));
    case "tape":
      return [...game.answers]
        .sort(([, a], [, b]) => Number(b) - Number(a))
        .map(([id, taps]) => result(id, name(id), [], { avatar: avatar(id), detail: taps }));
    case "imposteur":
    case "susceptible":
      return [...countValues(game.answers.values()).keys()]
        .map((id) => result(id, name(id), chose(game.answers, id), { avatar: avatar(id) }))
        .sort(byVoters);
    case "actionverite":
      return game.entries.map((e) => result(e.id, e.text, chose(game.votes, e.id)));
    case "auteur":
      return [...countValues(game.votes.values()).keys()]
        .map((id) => result(id, name(id), chose(game.votes, id), { avatar: avatar(id) }))
        .sort(byVoters);
    case "onde":
    case "estimation":
      return [...game.answers]
        .sort(([, a], [, b]) => Math.abs(Number(a) - prompt.target!) - Math.abs(Number(b) - prompt.target!))
        .map(([id, value]) => result(id, name(id), [], { avatar: avatar(id), detail: value }));
    case "punchline":
      return game.entries
        .map((e) => result(e.id, e.text, chose(game.votes, e.id), { avatar: avatar(e.authorId), detail: name(e.authorId) }))
        .sort(byVoters);
    default:
      return (prompt.options ?? []).map((label, i) => result(String(i), label, chose(game.answers, String(i))));
  }
}

/** Le mot que ce joueur a le droit de voir. */
function secretFor(game: Game, me: string | null): string | null {
  const prompt = game.prompts[game.round - 1]!;
  if (!me || game.phase !== "question") return null;
  if (game.type === "dessin") return me === game.holder ? prompt.secret! : null;
  if (game.type === "onde") return me === game.holder ? String(prompt.target) : null;
  if (game.type === "tabou") return me === game.holder ? `${prompt.secret}|${prompt.decoy}` : null;
  if (game.type === "imposteur") return (me === game.holder ? prompt.decoy : prompt.secret) ?? null;
  return null;
}

function solution(room: Room, game: Game): string | null {
  const prompt = game.prompts[game.round - 1]!;
  if (game.type === "auteur") {
    const author = room.players.get(game.holder ?? "");
    return author ? `C’était ${author.pseudo} !` : null;
  }
  if (isGuessing(game.type)) return `C’était « ${prompt.secret} »`;
  if (game.type === "imposteur") {
    const impostor = room.players.get(game.holder ?? "");
    return `L’imposteur : ${impostor?.pseudo ?? "parti"} (« ${prompt.decoy} » au lieu de « ${prompt.secret} »)`;
  }
  if (game.type === "onde") return `La cible était à ${prompt.target} %`;
  return prompt.target === undefined ? null : `Réponse : ${prompt.target}`;
}

function gageView(room: Room, gage: { playerId: string; text: string }) {
  const player = room.players.get(gage.playerId);
  return player ? { pseudo: player.pseudo, avatar: player.avatar, text: gage.text } : null;
}

/** Score moyen par joueur, pour ne pas avantager l'équipe la plus nombreuse. */
function teamScores(room: Room, game: Game): number[] | null {
  if (!game.teams) return null;
  return [0, 1].map((team) => {
    const ids = [...room.players.keys()].filter((id) => game.teams!.get(id) === team);
    const total = ids.reduce((sum, id) => sum + (game.scores.get(id) ?? 0), 0);
    return ids.length ? Math.round((total / ids.length) * 10) / 10 : 0;
  });
}

function gameView(room: Room, me: string | null, now: number): GameView | null {
  const game = room.game;
  if (!game) return null;
  const players = [...room.players.values()];
  const prompt = game.prompts[game.round - 1]!;
  const revealed = game.phase === "reveal" || game.phase === "podium";
  const given = game.phase === "vote" ? game.votes : game.answers;
  return {
    type: game.type,
    adult: game.adult,
    phase: game.phase,
    round: game.round,
    totalRounds: game.totalRounds,
    prompt: prompt.text,
    // La mèche de la bombe ne doit pas être connue des clients.
    remainingMs: (game.type === "bombe" || game.type === "reflexe") && !revealed ? 0 : Math.max(0, game.deadline - now),
    multiplier: game.multiplier,
    // L'imposteur reste secret jusqu'à la révélation.
    holder: (game.type === "imposteur" || game.type === "auteur") && !revealed ? null : game.holder,
    secret: secretFor(game, me),
    strokes: game.strokes,
    go: game.go,
    teams: teamScores(room, game),
    myTeam: (me ? game.teams?.get(me) : null) ?? null,
    teamOf: game.teams ? Object.fromEntries(game.teams) : {},
    // Seuls les écrans (sans joueur) reçoivent la vidéo : les téléphones ne peuvent pas lire le titre.
    clip: me === null && game.phase !== "podium" ? (prompt.clip ?? null) : null,
    gage: game.phase === "podium" && game.gage ? gageView(room, game.gage) : null,
    answered: [...given.keys()],
    myAnswer: (me && given.get(me)) || null,
    choices: revealed ? [] : choices(room, game, me),
    results: revealed || game.type === "tape" ? results(room, game) : [],
    solution: revealed ? solution(room, game) : null,
    myGain: (revealed && me && game.gains.get(me)) || 0,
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
