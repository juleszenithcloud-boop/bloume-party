import { randomUUID } from "node:crypto";
import { BOMB_MAX_MS, BOMB_MIN_MS, DRAW_DURATION_MS, IMPOSTOR_DURATION_MS, MIN_PLAYERS_FOR_TEAMS, MIN_PLAYERS_TO_PLAY, PERFORM_DURATION_MS, REVEAL_DURATION_MS, TAP_DURATION_MS, TAPS_PER_SECOND_MAX, VOTE_DURATION_MS, WRITE_DURATION_MS } from "@/shared/constants";
import { ANSWER_MAX, BAC_CATEGORIES, GAMES, isGuessing, type GameType } from "@/shared/games";
import gages from "@/data/gages.json";
import { drawPrompts } from "./prompts";
import { RoomError, type Game, type Prompt, type Room } from "./types";

export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

const connected = (room: Room) => [...room.players.values()].filter((p) => p.connections > 0);
function duration(type: GameType): number {
  if (type === "punchline") return WRITE_DURATION_MS;
  if (type === "tape") return TAP_DURATION_MS;
  if (type === "dessin") return DRAW_DURATION_MS;
  if (type === "menteur" || type === "petitbac" || type === "auteur") return WRITE_DURATION_MS;
  if (type === "onde" || type === "tabou") return 60_000;
  if (type === "blindtest") return 30_000;
  if (type === "emoji" || type === "anagramme") return 45_000;
  // Attente secrète avant le feu vert, puis 3 secondes pour taper.
  if (type === "reflexe") return 6000 + Math.random() * 6000;
  if (type === "imposteur") return IMPOSTOR_DURATION_MS;
  // La mèche de la bombe est secrète et aléatoire.
  if (type === "bombe") return BOMB_MIN_MS + Math.random() * (BOMB_MAX_MS - BOMB_MIN_MS);
  return VOTE_DURATION_MS;
}

const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;

/** Donne la bombe à un autre joueur connecté, au hasard. */
export function passBomb(room: Room): void {
  const game = room.game!;
  const others = connected(room).filter((p) => p.id !== game.holder);
  if (others.length) game.holder = pick(others).id;
}

/** Désigne le porteur de la manche : bombe, dessinateur ou imposteur. */
function assignRole(room: Room): void {
  const game = room.game!;
  game.go = false;
  game.goAt = game.deadline - 3000;
  const present = connected(room);
  if (game.type === "bombe") passBomb(room);
  if (game.type === "dessin" || game.type === "onde") game.holder = present[(game.round - 1) % present.length]?.id ?? null;
  if (game.type === "imposteur") game.holder = present.length ? pick(present).id : null;
  if (game.type === "auteur") game.holder = null;
  if (game.type === "tabou" || game.type === "actionverite") game.holder = present[(game.round - 1) % present.length]?.id ?? null;
  if (game.type === "actionverite") game.prompts[game.round - 1]!.text = `${room.players.get(game.holder ?? "")?.pseudo ?? "?"}, action ou vérité ?`;
}

/** Ignore majuscules, accents, tirets et articles pour comparer une proposition. */
export const normalize = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/^\s*(le|la|les|un|une|des|l['’])\s*/, "").replace(/[^a-z0-9]/g, "");

const MAX_DRAWING = 40_000;

export function draw(room: Room, playerId: string, round: number, strokes: number[][], clear: boolean): void {
  const game = room.game;
  if (!game || game.type !== "dessin" || game.phase !== "question" || game.round !== round) throw new RoomError("Trop tard pour dessiner.");
  if (game.holder !== playerId) throw new RoomError("Ce n’est pas à toi de dessiner.");
  if (clear) game.strokes = [];
  let size = game.strokes.reduce((n, s) => n + s.length, 0);
  for (const stroke of strokes) {
    size += stroke.length;
    if (size > MAX_DRAWING) throw new RoomError("Dessin trop long, efface un peu.");
    game.strokes.push(stroke);
  }
}

export function startGame(
  room: Room,
  type: GameType,
  adult: boolean,
  now: number,
  prompts: Prompt[] = drawPrompts(type, adult && GAMES[type].adult, GAMES[type].rounds, shuffle),
  teams = false,
): void {
  if (room.game && room.game.phase !== "podium") throw new RoomError("Une partie est déjà en cours.");
  if (connected(room).length < MIN_PLAYERS_TO_PLAY) {
    throw new RoomError(`Il faut au moins ${MIN_PLAYERS_TO_PLAY} joueurs connectés.`);
  }
  if (teams && connected(room).length < MIN_PLAYERS_FOR_TEAMS) {
    throw new RoomError(`Il faut au moins ${MIN_PLAYERS_FOR_TEAMS} joueurs pour un duel.`);
  }
  room.game = {
    // Équipes tirées au sort, de tailles égales à un joueur près.
    teams: teams ? new Map(shuffle(connected(room)).map((p, i) => [p.id, (i % 2) as 0 | 1])) : null,
    type,
    adult: adult && GAMES[type].adult,
    phase: "question",
    round: 1,
    totalRounds: prompts.length,
    prompts,
    deadline: now + duration(type),
    answers: new Map(),
    entries: [],
    votes: new Map(),
    winners: [],
    gains: new Map(),
    scores: new Map(),
    multiplier: 1,
    holder: null,
    strokes: [],
    goAt: 0,
    go: false,
    gage: null,
  };
  assignRole(room);
}

/** Vérifie une réponse selon le jeu et renvoie sa forme enregistrée. */
function parseAnswer(room: Room, game: Game, value: string, playerId: string): string {
  const prompt = game.prompts[game.round - 1]!;
  switch (game.type) {
    case "imposteur":
      if (!room.players.has(value)) throw new RoomError("Joueur inconnu.");
      return value;
    case "susceptible":
      if (!room.players.has(value)) throw new RoomError("Joueur inconnu.");
      return value;
    case "onde": {
      if (game.holder === playerId) throw new RoomError("Toi, tu donnes l’indice !");
      const position = Number(value);
      if (!Number.isInteger(position) || position < 0 || position > 100) throw new RoomError("Réponse invalide.");
      return String(position);
    }
    case "estimation": {
      const text = value.replace(/\s/g, "").replace(",", ".");
      if (!/^-?\d{1,12}(\.\d+)?$/.test(text)) throw new RoomError("Entre un nombre.");
      return String(Number(text));
    }
    case "petitbac": {
      const words = value.replace(/[\p{Cc}\p{Cf}]/gu, "").split("|");
      if (words.length !== BAC_CATEGORIES.length) throw new RoomError("Réponse invalide.");
      return words.map((w) => w.trim().slice(0, 30)).join("|");
    }
    case "auteur":
    case "menteur":
    case "punchline": {
      const text = value.replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim().slice(0, ANSWER_MAX);
      if (!text) throw new RoomError("Écris quelque chose !");
      if (game.type === "menteur" && normalize(text) === normalize(prompt.secret!)) throw new RoomError("C’est la vraie réponse ! Invente autre chose.");
      return text;
    }
    default: {
      if (!prompt.options?.some((_, i) => String(i) === value)) throw new RoomError("Réponse invalide.");
      return value;
    }
  }
}

/** Réponse d'un joueur : un choix, un nombre, un texte, ou le vote pour une réplique. */
export function answer(room: Room, playerId: string, round: number, value: string, now: number): void {
  const game = room.game;
  const open = game && (game.phase === "question" || game.phase === "vote");
  if (!game || !open || game.round !== round || now > game.deadline) throw new RoomError("Trop tard pour répondre.");
  if (!room.players.has(playerId)) throw new RoomError("Joueur inconnu.");
  if (game.type === "bombe") {
    if (game.holder !== playerId) throw new RoomError("Tu n’as pas la bombe.");
    passBomb(room);
    return;
  }
  if (game.type === "tape") {
    const taps = Number(value);
    if (!Number.isInteger(taps) || taps < 1) throw new RoomError("Réponse invalide.");
    // Le téléphone annonce ses tapes, le serveur plafonne au rythme humain.
    const elapsed = TAP_DURATION_MS - (game.deadline - now);
    const cap = Math.ceil((elapsed / 1000) * TAPS_PER_SECOND_MAX);
    game.answers.set(playerId, String(Math.min(cap, Number(game.answers.get(playerId) ?? 0) + taps)));
    return;
  }
  if (game.phase === "vote") {
    const entry = game.entries.find((e) => e.id === value);
    if (!entry) throw new RoomError("Réplique inconnue.");
    if (entry.authorId === playerId) throw new RoomError("Pas pour la tienne !");
    if (game.votes.has(playerId)) throw new RoomError("Tu as déjà voté.");
    game.votes.set(playerId, entry.id);
    return;
  }
  if (game.answers.has(playerId)) throw new RoomError("Tu as déjà répondu.");
  if (game.type === "actionverite" && game.holder !== playerId) throw new RoomError("Ce n’est pas ton tour.");
  if (game.type === "reflexe") {
    if (game.answers.has(playerId)) throw new RoomError("Tu as déjà tapé.");
    game.answers.set(playerId, now >= game.goAt ? String(Math.round(now - game.goAt)) : "trop tôt");
    return;
  }
  if (isGuessing(game.type)) {
    if (game.type === "dessin" && game.holder === playerId) throw new RoomError("C’est toi qui dessines !");
    if (game.type === "tabou" && game.holder === playerId) throw new RoomError("C’est toi qui fais deviner !");
    if (normalize(value) !== normalize(game.prompts[game.round - 1]!.secret!)) throw new RoomError("Raté, essaie encore !");
    game.answers.set(playerId, "trouvé");
    return;
  }
  game.answers.set(playerId, parseAnswer(room, game, value, playerId));
}

/** Vrai quand plus aucun joueur connecté n'a à répondre : les absents ne bloquent pas. */
export function everyoneDone(room: Room): boolean {
  const game = room.game;
  if (!game || game.type === "bombe" || game.type === "tape") return false;
  const present = connected(room);
  if (present.length === 0) return false;
  if (game.phase === "question") {
    if (game.type === "actionverite") return game.answers.has(game.holder ?? "");
    return present.every((p) => game.answers.has(p.id) || ((game.type === "dessin" || game.type === "tabou" || game.type === "onde") && p.id === game.holder));
  }
  if (game.phase === "vote") {
    return present.every((p) => game.votes.has(p.id) || !game.entries.some((e) => e.authorId !== p.id));
  }
  return false;
}

export function countValues(values: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

/** Les choix les plus fréquents. Il faut au moins 2 voix ; les ex æquo comptent tous. */
export function majority(answers: Map<string, string>): string[] {
  const counts = countValues(answers.values());
  const top = Math.max(0, ...counts.values());
  if (top < 2) return [];
  return [...counts].filter(([, n]) => n === top).map(([value]) => value);
}

/** Les joueurs au plus près du nombre à deviner. */
export function closest(answers: Map<string, string>, target: number): string[] {
  const distance = (value: string) => Math.abs(Number(value) - target);
  const best = Math.min(...[...answers.values()].map(distance));
  return [...answers].filter(([, value]) => distance(value) === best).map(([id]) => id);
}

/** Calcule les bons choix (`winners`) et les points de la manche (`gains`). */
function score(game: Game, players: string[]): void {
  const prompt = game.prompts[game.round - 1]!;
  const give = (playerId: string, points = 1) => game.gains.set(playerId, (game.gains.get(playerId) ?? 0) + points);
  const whoChose = (values: string[]) => [...game.answers].filter(([, v]) => values.includes(v)).map(([id]) => id);

  switch (game.type) {
    case "menteur": {
      const truth = game.entries.find((e) => e.authorId === "");
      game.winners = truth ? [truth.id] : [];
      for (const [voter, entryId] of game.votes) {
        const entry = game.entries.find((e) => e.id === entryId);
        if (entry) give(entry.authorId || voter, entry.authorId ? 1 : 2);
      }
      break;
    }
    case "petitbac": {
      const letter = normalize(prompt.secret!);
      // normalize retire les articles : « Lapin » reste « lapin ».
      const word = (answer: string, i: number) => {
        const value = normalize(answer.split("|")[i] ?? "");
        return value.length > 1 && value.startsWith(letter) ? value : "";
      };
      BAC_CATEGORIES.forEach((_, i) => {
        const counts = countValues([...game.answers.values()].map((a) => word(a, i)).filter(Boolean));
        for (const [id, a] of game.answers) if (word(a, i)) give(id, counts.get(word(a, i)) === 1 ? 2 : 1);
      });
      const top = Math.max(0, ...game.gains.values());
      game.winners = [...game.gains].filter(([, n]) => top > 0 && n === top).map(([id]) => id);
      break;
    }
    case "onde": {
      const points = (v: string) => {
        const gap = Math.abs(Number(v) - prompt.target!);
        return gap <= 5 ? 3 : gap <= 12 ? 2 : gap <= 22 ? 1 : 0;
      };
      let best = 0;
      for (const [id, v] of game.answers) {
        const won = points(v);
        best = Math.max(best, won);
        if (won) give(id, won);
        if (won) game.winners.push(id);
      }
      // Celui qui a donné l'indice marque autant que le meilleur.
      if (best && game.holder && players.includes(game.holder)) give(game.holder, best);
      break;
    }
    case "emoji":
    case "anagramme":
      game.winners = [...game.answers.keys()];
      game.winners.forEach((id, i) => give(id, i === 0 ? 2 : 1));
      break;
    case "reflexe": {
      const ranked = [...game.answers].filter(([, v]) => v !== "trop tôt").sort(([, a], [, b]) => Number(a) - Number(b));
      ranked.slice(0, 3).forEach(([id], i) => give(id, 3 - i));
      game.winners = ranked.slice(0, 1).map(([id]) => id);
      break;
    }
    case "tabou":
    case "dessin": {
      const found = [...game.answers.keys()];
      game.winners = found;
      found.forEach((id, i) => give(id, i === 0 ? 2 : 1));
      if (found.length && game.holder) give(game.holder, 2);
      break;
    }
    case "actionverite": {
      const counts = countValues(game.votes.values());
      const success = game.votes.size > 0 && (counts.get("oui") ?? 0) >= (counts.get("non") ?? 0);
      game.winners = success ? ["oui"] : ["non"];
      // Une action réussie vaut plus qu'une vérité.
      if (success && game.holder) give(game.holder, game.answers.get(game.holder) === "0" ? 3 : 2);
      break;
    }
    case "auteur": {
      const author = game.holder;
      if (!author || !players.includes(author)) break;
      game.winners = [author];
      for (const [voter, target] of game.votes) {
        if (voter === author) continue;
        if (target === author) give(voter);
        else give(author);
      }
      break;
    }
    case "imposteur": {
      const impostor = game.holder;
      if (!impostor || !players.includes(impostor)) break;
      game.winners = [impostor];
      // Démasqué seulement s'il est seul en tête des votes.
      const top = majority(game.answers);
      if (top.length === 1 && top[0] === impostor) players.filter((id) => id !== impostor).forEach((id) => give(id));
      else give(impostor, 3);
      break;
    }
    case "bombe":
      game.winners = game.holder ? [game.holder] : [];
      for (const id of players) if (id !== game.holder) give(id);
      break;
    case "tape": {
      const ranked = [...game.answers].sort(([, a], [, b]) => Number(b) - Number(a));
      for (const [id, taps] of ranked) {
        const place = ranked.filter(([, other]) => Number(other) > Number(taps)).length;
        if (place < 3) give(id, 3 - place);
        if (place === 0) game.winners.push(id);
      }
      break;
    }
    case "susceptible":
    case "prefer":
      game.winners = majority(game.answers);
      whoChose(game.winners).forEach((id) => give(id));
      break;
    case "blindtest": {
      game.winners = [String(prompt.correct)];
      // Les réponses sont gardées dans leur ordre d'arrivée.
      whoChose(game.winners).forEach((id, i) => give(id, i === 0 ? 2 : 1));
      break;
    }
    case "quiz":
    case "intrus":
    case "vraifaux":
      game.winners = [String(prompt.correct)];
      whoChose(game.winners).forEach((id) => give(id));
      break;
    case "jamais":
      game.winners = ["0"];
      whoChose(game.winners).forEach((id) => give(id));
      break;
    case "estimation":
      game.winners = closest(game.answers, prompt.target!);
      game.winners.forEach((id) => give(id));
      break;
    case "punchline": {
      const counts = countValues(game.votes.values());
      const top = Math.max(0, ...counts.values());
      game.winners = game.entries.filter((e) => top > 0 && counts.get(e.id) === top).map((e) => e.id);
      for (const entry of game.entries) {
        const votes = counts.get(entry.id) ?? 0;
        if (votes) give(entry.authorId, votes);
      }
      break;
    }
  }
}

/** Passe à la suite : des réponses au vote (répliques), puis à la révélation. */
export function advance(room: Room, now: number): void {
  const game = room.game;
  if (!game) return;
  const lying = game.type === "menteur";
  if (game.phase === "question" && ((game.type === "punchline" && game.answers.size >= 2) || (lying && game.answers.size >= 1))) {
    const entries = [...game.answers].map(([authorId, text]) => ({ id: randomUUID(), authorId, text }));
    // La vérité se cache parmi les mensonges ; elle n'a pas d'auteur.
    if (lying) entries.push({ id: randomUUID(), authorId: "", text: game.prompts[game.round - 1]!.secret! });
    game.entries = shuffle(entries);
    game.phase = "vote";
    game.deadline = now + VOTE_DURATION_MS;
    return;
  }
  if (game.phase === "question" && game.type === "actionverite" && game.holder) {
    const prompt = game.prompts[game.round - 1]!;
    // Sans réponse à temps, le sort choisit.
    const chosen = game.answers.get(game.holder) ?? String(Math.floor(Math.random() * 2));
    game.answers.set(game.holder, chosen);
    prompt.text = `${room.players.get(game.holder)?.pseudo ?? "?"} — ${chosen === "0" ? "Action" : "Vérité"} : ${prompt.options![Number(chosen)]}`;
    // Le joueur concerné est l'auteur des deux lignes : il ne peut pas voter pour lui.
    game.entries = [{ id: "oui", authorId: game.holder, text: "👍 Réussi" }, { id: "non", authorId: game.holder, text: "👎 Raté" }];
    game.phase = "vote";
    game.deadline = now + PERFORM_DURATION_MS;
    return;
  }
  if (game.phase === "question" && game.type === "auteur" && game.answers.size >= 1) {
    const [author, written] = pick([...game.answers]);
    const prompt = game.prompts[game.round - 1]!;
    game.holder = author;
    prompt.text = `${prompt.text} « ${written} »`;
    game.entries = [...room.players.values()].map((p) => ({ id: p.id, authorId: "", text: p.pseudo }));
    game.phase = "vote";
    game.deadline = now + VOTE_DURATION_MS;
    return;
  }
  if (game.phase !== "question" && game.phase !== "vote") return;
  score(game, connected(room).map((p) => p.id));
  for (const [playerId, base] of game.gains) {
    const points = base * game.multiplier;
    game.gains.set(playerId, points);
    const player = room.players.get(playerId);
    if (!player) continue;
    player.score += points;
    game.scores.set(playerId, (game.scores.get(playerId) ?? 0) + points);
  }
  game.phase = "reveal";
  game.deadline = now + REVEAL_DURATION_MS;
}

export function nextRound(room: Room, now: number): void {
  const game = room.game;
  if (!game || game.phase !== "reveal") return;
  if (game.round >= game.totalRounds) {
    game.phase = "podium";
    game.gage = drawGage(room, game);
    return;
  }
  game.round += 1;
  game.phase = "question";
  game.answers = new Map();
  game.entries = [];
  game.votes = new Map();
  game.winners = [];
  game.gains = new Map();
  game.strokes = [];
  game.deadline = now + duration(game.type);
  // Dernière manche : points triplés. Entre-temps, une manche sur cinq compte double.
  game.multiplier = game.round === game.totalRounds ? 3 : Math.random() < 0.2 ? 2 : 1;
  assignRole(room);
}

/** Un des derniers au classement écope d'un gage. */
function drawGage(room: Room, game: Game): Game["gage"] {
  const ids = [...room.players.keys()];
  if (!ids.length) return null;
  const points = (id: string) => game.scores.get(id) ?? 0;
  const lowest = Math.min(...ids.map(points));
  return {
    playerId: pick(ids.filter((id) => points(id) === lowest)),
    text: pick(game.adult ? [...gages.base, ...gages.adult] : gages.base),
  };
}

/** Fait avancer la partie si une échéance est atteinte. Renvoie true si l'état a changé. */
export function tick(room: Room, now: number): boolean {
  const game = room.game;
  if (!game || game.phase === "podium") return false;
  if (game.phase === "reveal") {
    if (now < game.deadline) return false;
    nextRound(room, now);
  } else {
    if (game.type === "bombe" && !room.players.has(game.holder ?? "")) {
      passBomb(room);
      return true;
    }
    // Le dessinateur ou l'imposteur est parti : la manche s'arrête.
    const hasRole = ["dessin", "imposteur", "onde", "tabou", "actionverite"].includes(game.type) || (game.type === "auteur" && game.phase === "vote");
    const left = hasRole && !room.players.has(game.holder ?? "");
    if (game.type === "reflexe" && !game.go && now >= game.goAt && now < game.deadline) {
      game.go = true;
      return true;
    }
    if (!left && now < game.deadline && !everyoneDone(room)) return false;
    advance(room, now);
  }
  return true;
}

/** Retire de la partie tout ce qui concerne un joueur parti. */
export function forgetPlayer(game: Game, playerId: string): void {
  game.scores.delete(playerId);
  game.gains.delete(playerId);
  game.answers.delete(playerId);
  if ((game.type === "susceptible" || game.type === "imposteur") && game.phase === "question") {
    for (const [voter, target] of game.answers) if (target === playerId) game.answers.delete(voter);
  }
  const gone = new Set(game.entries.filter((e) => e.authorId === playerId).map((e) => e.id));
  game.entries = game.entries.filter((e) => !gone.has(e.id));
  game.votes.delete(playerId);
  for (const [voter, entry] of game.votes) if (gone.has(entry)) game.votes.delete(voter);
}
