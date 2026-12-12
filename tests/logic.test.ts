import { describe, expect, it } from "vitest";
import { questionText } from "@/shared/question";
import { clientIp, joinBaseUrl, publicBaseUrl } from "@/server/net";
import { RateLimiter } from "@/server/rateLimit";
import { majority, nextRound, reveal, startGame, tick, vote } from "@/server/rooms/game";
import { addTrack, finishTrack, voteTrack } from "@/server/rooms/music";
import { addPlayer, createRoom, expireHost, isExpired, removePlayer } from "@/server/rooms/room";
import { roomView } from "@/server/rooms/view";
import { parseVideoId } from "@/server/youtube";
import { HOST_GRACE_MS, ROOM_TTL_MS, VOTE_DURATION_MS } from "@/shared/constants";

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

describe("votes et scores", () => {
  const votes = (...targets: string[]) => new Map(targets.map((t, i) => [`v${i}`, t]));

  it("désigne la majorité, avec ex æquo, sinon personne", () => {
    expect(majority(votes("a", "a", "b"))).toEqual(["a"]);
    expect(majority(votes("a", "a", "b", "b", "c"))).toEqual(["a", "b"]);
    expect(majority(votes("a", "b", "c"))).toEqual([]);
    expect(majority(votes())).toEqual([]);
  });

  it("donne 1 point à ceux qui ont voté comme la majorité", () => {
    const { room, ids, players } = party();
    startGame(room, ["q1", "q2"], 0);
    vote(room, ids[0]!, 1, ids[1]!, 1);
    vote(room, ids[1]!, 1, ids[1]!, 1);
    vote(room, ids[2]!, 1, ids[0]!, 1);
    expect(tick(room, 2)).toBe(true);
    expect(players.map((p) => p.score)).toEqual([1, 1, 0]);
  });

  it("cache les votes avant la révélation et refuse de voter deux fois", () => {
    const { room, ids } = party();
    startGame(room, ["q1"], 0);
    vote(room, ids[0]!, 1, ids[1]!, 1);
    expect(() => vote(room, ids[0]!, 1, ids[2]!, 2)).toThrow("déjà voté");
    const view = roomView(room, ids[2]!, false, 2).game!;
    expect(view).toMatchObject({ results: [], winners: [], myVote: null });
  });

  it("n'attend pas les absents et révèle au bout de 30 s", () => {
    const { room, ids, players } = party(["A", "B", "C", "D"]);
    startGame(room, ["q1"], 0);
    players[3]!.connections = 0;
    vote(room, ids[0]!, 1, ids[3]!, 1);
    vote(room, ids[1]!, 1, ids[3]!, 1);
    expect(tick(room, 2)).toBe(false);
    expect(tick(room, VOTE_DURATION_MS)).toBe(true);
    expect(room.game!.phase).toBe("reveal");
    expect(players[0]!.score).toBe(1);
  });

  it("enchaîne 10 manches puis le podium", () => {
    const { room } = party();
    startGame(room, Array.from({ length: 30 }, (_, i) => `q${i}`), 0);
    for (let i = 0; i < 10; i++) {
      expect(room.game!.round).toBe(i + 1);
      reveal(room, 0);
      nextRound(room, 0);
    }
    expect(room.game!.phase).toBe("podium");
  });

  it("exige 3 joueurs connectés", () => {
    const { room } = party(["A", "B"]);
    expect(() => startGame(room, ["q"], 0)).toThrow("au moins 3");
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
    expect(joinBaseUrl(headers, 3000, true, "https://autre.example")).toBe("https://autre.example");
  });
});
