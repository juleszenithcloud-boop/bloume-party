import { describe, expect, it } from "vitest";
import { questionText } from "@/shared/question";
import { clientIp, joinBaseUrl, publicBaseUrl } from "@/server/net";
import { RateLimiter } from "@/server/rateLimit";
import { advance, answer, majority, nextRound, normalize, shuffle, startGame, tick } from "@/server/rooms/game";
import { drawPrompts, promptsFor } from "@/server/rooms/prompts";
import { GAME_TYPES, GAMES } from "@/shared/games";
import { addTrack, finishTrack, voteTrack } from "@/server/rooms/music";
import { addPlayer, createRoom, expireHost, isExpired, removePlayer } from "@/server/rooms/room";
import { roomView } from "@/server/rooms/view";
import { parseVideoId } from "@/server/youtube";
import { BOMB_MAX_MS, TAP_DURATION_MS, HOST_GRACE_MS, ROOM_TTL_MS, VOTE_DURATION_MS } from "@/shared/constants";

const video = (n: number) => ({ videoId: `video${String(n).padStart(6, "0")}`, title: `Titre ${n}`, thumbnail: "" });

function party(names = ["Ana", "Bob", "Cléo"]) {
  const room = createRoom("ABCD", 0);
  const players = names.map((name) => {
    const p = addPlayer(room, name, "🦊");
    p.connections = 1;
    return p;
  });
  return { room, ids: players.map((p) => p.id), players };
}

describe("salon", () => {
  it("refuse un pseudo déjà pris, sans tenir compte de la casse", () => {
    const { room } = party();
    expect(() => addPlayer(room, "ANA", "🐼")).toThrow("déjà pris");
  });

  it("refuse le 21e joueur", () => {
    const { room } = party(Array.from({ length: 20 }, (_, i) => `J${i}`));
    expect(() => addPlayer(room, "Trop", "🐼")).toThrow("plein");
  });

  it("transmet les commandes quand l'hôte reste absent", () => {
    const { room, ids, players } = party();
    room.hostPlayerId = ids[0]!;
    players[0]!.connections = 0;
    players[0]!.disconnectedAt = 1000;
    expect(expireHost(room, 1000 + HOST_GRACE_MS - 1)).toBe(false);
    expect(expireHost(room, 1000 + HOST_GRACE_MS)).toBe(true);
    expect(room.hostPlayerId).toBe(ids[1]);
  });

  it("expire après 2 h d'inactivité", () => {
    const { room } = party();
    expect(isExpired(room, ROOM_TTL_MS - 1)).toBe(false);
    expect(isExpired(room, ROOM_TTL_MS)).toBe(true);
  });
});

describe("file de musique", () => {
  it("joue le premier titre tout de suite, puis trie par score et ancienneté", () => {
    const { room, ids } = party();
    addTrack(room, ids[0]!, video(0));
    const a = addTrack(room, ids[0]!, video(1));
    const b = addTrack(room, ids[1]!, video(2));
    const c = addTrack(room, ids[2]!, video(3));
    voteTrack(room, ids[0]!, c.id, 1);
    voteTrack(room, ids[0]!, a.id, -1);
    expect(roomView(room, null, false, 0).queue.map((t) => t.id)).toEqual([c.id, b.id, a.id]);
    finishTrack(room, room.current!.id);
    expect(room.current!.id).toBe(c.id);
  });

  it("compte un seul vote par joueur et permet de le retirer", () => {
    const { room, ids } = party();
    addTrack(room, ids[0]!, video(0));
    const track = addTrack(room, ids[0]!, video(1));
    voteTrack(room, ids[1]!, track.id, 1);
    voteTrack(room, ids[1]!, track.id, 1);
    expect(track.votes.size).toBe(1);
    voteTrack(room, ids[1]!, track.id, -1);
    expect(roomView(room, ids[1]!, false, 0).queue[0]).toMatchObject({ score: -1, myVote: -1 });
    voteTrack(room, ids[1]!, track.id, 0);
    expect(track.votes.size).toBe(0);
  });

  it("limite à 3 titres en attente et refuse les doublons", () => {
    const { room, ids } = party();
    for (let i = 0; i < 4; i++) addTrack(room, ids[0]!, video(i));
    expect(() => addTrack(room, ids[0]!, video(9))).toThrow("3 titres");
    expect(() => addTrack(room, ids[1]!, video(0))).toThrow("déjà dans la file");
    expect(() => addTrack(room, ids[1]!, video(2))).toThrow("déjà dans la file");
  });

  it("ne saute pas deux titres si la fin est signalée deux fois", () => {
    const { room, ids } = party();
    const first = addTrack(room, ids[0]!, video(0));
    const second = addTrack(room, ids[0]!, video(1));
    expect(finishTrack(room, first.id)).toBe(true);
    expect(finishTrack(room, first.id)).toBe(false);
    expect(room.current!.id).toBe(second.id);
  });

  it("retire les titres et les votes d'un joueur expulsé", () => {
    const { room, ids } = party();
    addTrack(room, ids[0]!, video(0));
    const mine = addTrack(room, ids[0]!, video(1));
    addTrack(room, ids[1]!, video(2));
    voteTrack(room, ids[1]!, mine.id, 1);
    removePlayer(room, ids[1]!);
    expect(room.queue).toHaveLength(1);
    expect(mine.votes.size).toBe(0);
  });
});

describe("jeux", () => {
  const answers = (...values: string[]) => new Map(values.map((v, i) => [`v${i}`, v]));
  const play = (room: ReturnType<typeof party>["room"], ids: string[], values: string[]) =>
    values.forEach((v, i) => answer(room, ids[i]!, room.game!.round, v, 1));

  it("désigne la majorité, avec ex æquo, sinon personne", () => {
    expect(majority(answers("a", "a", "b"))).toEqual(["a"]);
    expect(majority(answers("a", "a", "b", "b", "c"))).toEqual(["a", "b"]);
    expect(majority(answers("a", "b", "c"))).toEqual([]);
    expect(majority(answers())).toEqual([]);
  });

  it("donne 1 point à ceux qui ont voté comme la majorité", () => {
    const { room, ids, players } = party();
    startGame(room, "susceptible", false, 0);
    play(room, ids, [ids[1]!, ids[1]!, ids[0]!]);
    expect(tick(room, 2)).toBe(true);
    expect(players.map((p) => p.score)).toEqual([1, 1, 0]);
  });

  it("cache réponses et solution avant la fin, et refuse de répondre deux fois", () => {
    const { room, ids } = party();
    startGame(room, "estimation", false, 0, [{ text: "?", target: 100 }]);
    answer(room, ids[0]!, 1, "90", 1);
    expect(() => answer(room, ids[0]!, 1, "100", 2)).toThrow("déjà répondu");
    expect(() => answer(room, ids[1]!, 1, "beaucoup", 2)).toThrow("un nombre");
    expect(roomView(room, ids[2]!, false, 2).game).toMatchObject({ results: [], solution: null, myAnswer: null });
  });

  it("récompense la bonne réponse au quiz et le plus proche à l’estimation", () => {
    const quiz = party();
    startGame(quiz.room, "quiz", false, 0, [{ text: "?", options: ["a", "b", "c", "d"], correct: 2 }]);
    expect(() => answer(quiz.room, quiz.ids[0]!, 1, "7", 1)).toThrow("invalide");
    play(quiz.room, quiz.ids, ["2", "0", "2"]);
    advance(quiz.room, 2);
    expect(quiz.players.map((p) => p.score)).toEqual([1, 0, 1]);

    const guess = party();
    startGame(guess.room, "estimation", false, 0, [{ text: "?", target: 100 }]);
    play(guess.room, guess.ids, ["10", "110", "90"]);
    advance(guess.room, 2);
    expect(guess.players.map((p) => p.score)).toEqual([0, 1, 1]);
  });

  it("répliques : écriture, vote anonyme, 1 point par voix", () => {
    const { room, ids, players } = party();
    startGame(room, "punchline", false, 0);
    play(room, ids, ["un", "deux", "trois"]);
    tick(room, 2);
    expect(room.game!.phase).toBe("vote");
    const entry = (author: string) => room.game!.entries.find((e) => e.authorId === author)!.id;
    const choices = roomView(room, ids[0]!, false, 2).game!.choices;
    expect(choices).toHaveLength(2);
    expect(JSON.stringify(choices)).not.toContain(ids[1]);
    expect(() => answer(room, ids[0]!, 1, entry(ids[0]!), 3)).toThrow("la tienne");
    play(room, ids, [entry(ids[1]!), entry(ids[2]!), entry(ids[1]!)]);
    tick(room, 4);
    expect(players.map((p) => p.score)).toEqual([0, 2, 1]);
  });

  it("n’attend pas les absents et avance au bout du temps", () => {
    const { room, ids, players } = party(["A", "B", "C", "D"]);
    startGame(room, "susceptible", false, 0);
    players[3]!.connections = 0;
    play(room, ids, [ids[3]!, ids[3]!]);
    expect(tick(room, 2)).toBe(false);
    expect(tick(room, VOTE_DURATION_MS)).toBe(true);
    expect(room.game!.phase).toBe("reveal");
    expect(players[0]!.score).toBe(1);
  });

  it("chaque jeu va jusqu’au podium, avec ou sans mode 18+", () => {
    for (const type of GAME_TYPES) {
      for (const adult of [false, true]) {
        const { room } = party();
        startGame(room, type, adult, 0);
        expect(room.game!.totalRounds).toBe(GAMES[type].rounds);
        for (let i = 0; i < GAMES[type].rounds; i++) {
          advance(room, 0);
          if (room.game!.phase === "vote") advance(room, 0);
          nextRound(room, 0);
        }
        expect(room.game!.phase).toBe("podium");
      }
    }
  });

  it("ne sort les questions adultes qu’en mode 18+", () => {
    const family = new Set(promptsFor("punchline", false).map((p) => p.text));
    for (let i = 0; i < 20; i++) {
      expect(drawPrompts("punchline", false, 5, shuffle).every((p) => family.has(p.text))).toBe(true);
    }
    expect(drawPrompts("punchline", true, 5, shuffle).filter((p) => !family.has(p.text))).toHaveLength(3);
  });

  it("exige 3 joueurs connectés", () => {
    const { room } = party(["A", "B"]);
    expect(() => startGame(room, "quiz", false, 0)).toThrow("au moins 3");
  });
});

describe("utilitaires", () => {
  it("reconnaît les liens YouTube et rien d'autre", () => {
    const id = "dQw4w9WgXcQ";
    for (const url of [
      `https://www.youtube.com/watch?v=${id}&t=3`,
      `youtu.be/${id}?si=x`,
      `https://music.youtube.com/watch?v=${id}`,
      `https://youtube.com/shorts/${id}`,
      `https://m.youtube.com/live/${id}`,
    ]) expect(parseVideoId(url)).toBe(id);
    for (const url of ["bonjour", "https://evil.com/watch?v=" + id, "https://youtube.com.evil.com/watch?v=" + id, "https://youtu.be/court"]) {
      expect(parseVideoId(url)).toBeNull();
    }
  });

  it("limite la fréquence puis recharge", () => {
    const limiter = new RateLimiter(2, 1);
    expect([limiter.allow("a", 0), limiter.allow("a", 0), limiter.allow("a", 0)]).toEqual([true, true, false]);
    expect(limiter.allow("a", 1000)).toBe(true);
  });

  it("permet de forcer l'adresse du QR code", () => {
    expect(publicBaseUrl(3000, undefined, "192.168.1.5")).toBe("http://192.168.1.5:3000");
    expect(publicBaseUrl(3000, "10.0.0.2")).toBe("http://10.0.0.2:3000");
    expect(publicBaseUrl(3000, "mon-pc:8080")).toBe("http://mon-pc:8080");
    expect(publicBaseUrl(3000, "https://soiree.example/")).toBe("https://soiree.example");
  });
});

describe("questions", () => {
  it("écrit « d’ » devant une voyelle", () => {
    expect(questionText("… oublier ses clés ?")).toBe("Qui est le plus susceptible d’oublier ses clés ?");
    expect(questionText("… se perdre ?")).toBe("Qui est le plus susceptible de se perdre ?");
  });
});

describe("derrière un proxy", () => {
  const headers = { host: "party.example", "x-forwarded-proto": "https", "x-forwarded-for": "6.6.6.6, 1.2.3.4" };

  it("lit l'adresse du joueur seulement si le proxy est de confiance", () => {
    expect(clientIp(headers, "10.0.0.1", true)).toBe("1.2.3.4");
    expect(clientIp(headers, "10.0.0.1", false)).toBe("10.0.0.1");
  });

  it("met le domaine public dans le QR code", () => {
    expect(joinBaseUrl(headers, 3000, true, undefined)).toBe("https://party.example");
    expect(joinBaseUrl({ ...headers, "x-forwarded-proto": "wss" }, 3000, true, undefined)).toBe("https://party.example");
    expect(joinBaseUrl(headers, 3000, true, "https://autre.example")).toBe("https://autre.example");
  });
});

describe("jeux d'action", () => {
  it("bombe : seul le porteur la passe, la mèche reste secrète, les autres marquent", () => {
    const { room, ids, players } = party();
    startGame(room, "bombe", false, 0);
    const holder = room.game!.holder!;
    const other = ids.find((id) => id !== holder)!;
    expect(() => answer(room, other, 1, "pass", 1)).toThrow("pas la bombe");
    answer(room, holder, 1, "pass", 1);
    expect(room.game!.holder).not.toBe(holder);
    expect(roomView(room, null, false, 1).game!.remainingMs).toBe(0);
    const loser = room.game!.holder;
    expect(tick(room, BOMB_MAX_MS)).toBe(true);
    expect(players.map((p) => p.score)).toEqual(ids.map((id) => (id === loser ? 0 : 1)));
  });

  it("tape : plafonne la triche et donne 3, 2, 1 points", () => {
    const { room, ids, players } = party();
    startGame(room, "tape", false, 0);
    answer(room, ids[0]!, 1, "9999", 1000);
    answer(room, ids[1]!, 1, "10", 1000);
    answer(room, ids[2]!, 1, "5", 1000);
    expect(room.game!.answers.get(ids[0]!)).toBe("15");
    tick(room, TAP_DURATION_MS);
    expect(players.map((p) => p.score)).toEqual([3, 2, 1]);
  });

  it("triple la dernière manche et donne un gage à un des derniers", () => {
    const { room } = party();
    startGame(room, "tape", false, 0);
    for (let i = 0; i < 2; i++) {
      advance(room, 0);
      nextRound(room, 0);
    }
    expect(room.game!.multiplier).toBe(3);
    advance(room, 0);
    nextRound(room, 0);
    expect(roomView(room, null, false, 0).game!.gage!.text).toBeTruthy();
  });
});

describe("nouveaux jeux", () => {
  it("action ou vérité : le joueur choisit, les autres jugent", () => {
    const { room, ids, players } = party();
    startGame(room, "actionverite", false, 0);
    expect(() => answer(room, ids[1]!, 1, "0", 1)).toThrow();
    answer(room, ids[0]!, 1, "0", 1);
    tick(room, 2);
    expect(room.game!.phase).toBe("vote");
    expect(() => answer(room, ids[0]!, 1, "oui", 3)).toThrow();
    answer(room, ids[1]!, 1, "oui", 3);
    answer(room, ids[2]!, 1, "oui", 3);
    tick(room, 4);
    expect(players.map((p) => p.score)).toEqual([3, 0, 0]);
  });

  it("qui a écrit ça : l'auteur reste caché, puis les points tombent", () => {
    const { room, ids, players } = party();
    startGame(room, "auteur", false, 0);
    ids.forEach((id, i) => answer(room, id, 1, `réponse ${i}`, 1));
    tick(room, 2);
    const author = room.game!.holder!;
    expect(roomView(room, ids[0]!, false, 2).game!.holder).toBeNull();
    const [found, fooled] = ids.filter((id) => id !== author);
    answer(room, found!, 1, author, 3);
    answer(room, fooled!, 1, found!, 3);
    answer(room, author, 1, author, 3);
    tick(room, 4);
    expect(players.find((p) => p.id === author)!.score).toBe(1);
    expect(players.find((p) => p.id === found)!.score).toBe(1);
  });

  it("mot interdit : seul l'orateur voit le mot", () => {
    const { room, ids, players } = party();
    startGame(room, "tabou", false, 0);
    const word = room.game!.prompts[0]!.secret!;
    expect(roomView(room, ids[0]!, false, 0).game!.secret).toContain(word);
    expect(roomView(room, ids[1]!, false, 0).game!.secret).toBeNull();
    expect(() => answer(room, ids[0]!, 1, word, 1)).toThrow();
    answer(room, ids[1]!, 1, word, 1);
    answer(room, ids[2]!, 1, word, 1);
    tick(room, 2);
    expect(players.map((p) => p.score)).toEqual([2, 2, 1]);
  });
});

it("ignore l’article sans amputer le mot", () => {
  expect(normalize("Lapin")).toBe("lapin");
  expect(normalize("Le Lapin")).toBe("lapin");
  expect(normalize("L’été")).toBe("ete");
  expect(normalize("Desert")).toBe("desert");
});
