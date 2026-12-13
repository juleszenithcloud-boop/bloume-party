import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Server } from "socket.io";
import { io, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MemoryRoomStore } from "@/server/rooms/store";
import { attachSockets } from "@/server/socket";
import type { RoomView } from "@/shared/types";

// Chaque client de test a sa propre adresse, pour ne pas épuiser la limite de créations de salons.
process.env.TRUST_PROXY = "1";
let addresses = 0;

const server = createServer();
const ioServer = new Server(server);
const stop = attachSockets(ioServer, new MemoryRoomStore(), 3000, async (videoId) => ({ videoId, title: videoId, thumbnail: "" }));
let url = "";
const clients: Socket[] = [];

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, done));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  stop();
  clients.forEach((c) => c.disconnect());
  await ioServer.close();
});

function client() {
  const socket = io(url, { transports: ["websocket"], forceNew: true, extraHeaders: { "x-forwarded-for": `10.0.0.${++addresses}` } });
  const state: { view?: RoomView; events: string[] } = { events: [] };
  socket.on("state", (v) => (state.view = v));
  socket.on("kicked", () => state.events.push("kicked"));
  socket.on("closed", () => state.events.push("closed"));
  clients.push(socket);
  const send = (name: string, data: unknown = {}) => socket.timeout(2000).emitWithAck(name, data);
  return { socket, state, send };
}
const wait = () => new Promise((r) => setTimeout(r, 60));

describe("serveur temps réel", () => {
  it("menteur et petit bac : votes et points", async () => {
    const tv = client();
    const { code, hostKey } = await tv.send("room:create");
    await tv.send("tv:watch", { code, hostKey });
    const phones = [client(), client(), client()];
    for (const [i, p] of phones.entries()) await p.send("player:join", { code, pseudo: `M${i}`, avatar: "🦊" });
    await tv.send("game:start", { type: "menteur", adult: false });
    for (const [i, p] of phones.entries()) expect(await p.send("game:answer", { round: 1, value: `faux ${i}` })).toMatchObject({ ok: true });
    await wait();
    expect(tv.state.view!.game).toMatchObject({ phase: "vote" });
    expect(phones[0]!.state.view!.game!.choices).toHaveLength(3);
    await tv.send("game:stop");

    await tv.send("game:start", { type: "petitbac", adult: false });
    await wait();
    const letter = tv.state.view!.game!.prompt.slice(-1);
    for (const [i, p] of phones.entries()) await p.send("game:answer", { round: 1, value: `${letter}mot|${letter}a${i}||zz` });
    await wait();
    // Un mot partagé vaut 1, un mot unique 2.
    expect(phones[0]!.state.view!.game!.myGain).toBe(3);
  });

  it("longueur d’onde en duel : cible secrète, points d’équipe", async () => {
    const tv = client();
    const { code, hostKey } = await tv.send("room:create");
    await tv.send("tv:watch", { code, hostKey });
    const phones = [client(), client(), client(), client()];
    for (const [i, p] of phones.entries()) await p.send("player:join", { code, pseudo: `O${i}`, avatar: "🦊" });
    expect(await tv.send("game:start", { type: "onde", adult: false, teams: true })).toMatchObject({ ok: true });
    await wait();
    const clue = phones.find((p) => p.state.view!.game!.secret !== null)!;
    const target = clue.state.view!.game!.secret!;
    expect(tv.state.view!.game!.secret).toBeNull();
    const others = phones.filter((p) => p !== clue);
    for (const p of others) expect(await p.send("game:answer", { round: 1, value: target })).toMatchObject({ ok: true });
    await wait();
    expect(tv.state.view!.game).toMatchObject({ phase: "reveal", teams: [3, 3] });
    expect(others.map((p) => p.state.view!.game!.myTeam).every((t) => t === 0 || t === 1)).toBe(true);
  });

  it("blind test : la vidéo n’est envoyée qu’à la télé", async () => {
    const tv = client();
    const { code, hostKey } = await tv.send("room:create");
    await tv.send("tv:watch", { code, hostKey });
    const phones = [client(), client(), client()];
    for (const [i, p] of phones.entries()) await p.send("player:join", { code, pseudo: `B${i}`, avatar: "🦊" });
    await tv.send("game:start", { type: "blindtest", adult: false });
    await wait();
    expect(tv.state.view!.game!.clip).toMatchObject({ videoId: expect.any(String) });
    expect(phones[0]!.state.view!.game!.clip).toBeNull();
    expect(phones[0]!.state.view!.game!.choices).toHaveLength(4);
  });

  it("nouveaux jeux : se lancent, faux départ au réflexe", async () => {
    const tv = client();
    const { code, hostKey } = await tv.send("room:create");
    await tv.send("tv:watch", { code, hostKey });
    const phones = [client(), client(), client()];
    for (const [i, p] of phones.entries()) await p.send("player:join", { code, pseudo: `N${i}`, avatar: "🦊" });
    for (const type of ["emoji", "anagramme", "intrus", "reflexe"]) {
      expect(await tv.send("game:start", { type, adult: false })).toMatchObject({ ok: true });
      await wait();
      expect(tv.state.view!.game!.secret).toBeNull();
      if (type !== "reflexe") await tv.send("game:stop");
    }
    await phones[0]!.send("game:answer", { round: 1, value: "tap" });
    await wait();
    expect(phones[0]!.state.view!.game!.myAnswer).toBe("trop tôt");
    await tv.send("game:next");
    await wait();
    expect(tv.state.view!.game!.results[0]!.detail).toBe("Faux départ !");
  });

  it("dessin et imposteur : les secrets ne fuient pas", async () => {
    const tv = client();
    const { code, hostKey } = await tv.send("room:create");
    await tv.send("tv:watch", { code, hostKey });
    const phones = [client(), client(), client()] as const;
    for (const [i, p] of phones.entries()) await p.send("player:join", { code, pseudo: `D${i}`, avatar: "🦊" });
    await tv.send("game:start", { type: "dessin", adult: false });
    await wait();
    const drawer = phones.find((p) => p.state.view!.me === p.state.view!.game!.holder)!;
    const [first, second] = phones.filter((p) => p !== drawer);
    const word = drawer.state.view!.game!.secret!;
    expect(first!.state.view!.game!.secret).toBeNull();
    expect(tv.state.view!.game!.secret).toBeNull();
    expect(await first!.send("game:draw", { round: 1, strokes: [[1, 2]] })).toMatchObject({ ok: false });
    expect(await drawer.send("game:draw", { round: 1, strokes: [[1, 2, 3, 4]] })).toMatchObject({ ok: true });
    expect(await first!.send("game:answer", { round: 1, value: "zzz" })).toMatchObject({ ok: false, error: "Raté, essaie encore !" });
    await first!.send("game:answer", { round: 1, value: word.toUpperCase() });
    await second!.send("game:answer", { round: 1, value: word });
    await wait();
    expect(tv.state.view!.game).toMatchObject({ phase: "reveal", strokes: [[1, 2, 3, 4]] });
    await tv.send("game:stop");

    await tv.send("game:start", { type: "imposteur", adult: false });
    await wait();
    expect(tv.state.view!.game!.holder).toBeNull();
    const words = phones.map((p) => p.state.view!.game!.secret);
    expect(new Set(words).size).toBe(2);
    await tv.send("game:next");
    await wait();
    expect(tv.state.view!.game!.solution).toContain("imposteur");
  });

  it("code télé : la télé reçoit le salon, seul l'hôte peut la relier", async () => {
    const tv = client();
    let paired: { code: string; hostKey: string } | undefined;
    tv.socket.on("paired", (v) => (paired = v));
    const { pairCode } = await tv.send("tv:open");
    const phone = client();
    const made = await phone.send("tv:pair", { pairCode });
    await wait();
    expect(made).toMatchObject({ ok: true, code: paired!.code, hostKey: paired!.hostKey });
    expect(await phone.send("tv:pair", { pairCode })).toMatchObject({ ok: false });

    await phone.send("player:join", { code: made.code, pseudo: "Chef", avatar: "🦊", hostKey: made.hostKey });
    const guest = client();
    await guest.send("player:join", { code: made.code, pseudo: "Invite", avatar: "🦊" });
    const second = client();
    const next = await second.send("tv:open");
    expect(await guest.send("tv:pair", { pairCode: next.pairCode })).toMatchObject({ ok: false, error: "Réservé à l'hôte." });
    const linked = await phone.send("tv:pair", { pairCode: next.pairCode });
    expect(linked).toMatchObject({ ok: true, code: made.code });
    expect(linked.hostKey).toBeUndefined();
  });

  it("soirée : droits, reconnexion, télé rechargée, fermeture", async () => {
    const tv = client();
    const { code, hostKey } = await tv.send("room:create");
    expect(code).toMatch(/^[A-Z]{4}$/);
    const watch = await tv.send("tv:watch", { code, hostKey });
    expect(watch).toMatchObject({ ok: true, isHost: true });
    expect(watch.joinUrl).toContain(`/join/${code}`);

    const phones = [client(), client(), client()];
    const ids: { playerId: string; token: string }[] = [];
    for (const [i, phone] of phones.entries()) {
      ids.push(await phone.send("player:join", { code, pseudo: `J${i}`, avatar: "🦊" }));
    }
    const [a, b, c] = phones as [ReturnType<typeof client>, ReturnType<typeof client>, ReturnType<typeof client>];
    await wait();
    expect(tv.state.view!.players).toHaveLength(3);

    // Un téléphone ne peut rien faire qui soit réservé à l'hôte ou à la télé.
    for (const name of ["game:start", "game:stop", "host:close"]) {
      expect(await b.send(name, name === "game:start" ? { type: "quiz", adult: true } : {})).toMatchObject({ ok: false, error: "Réservé à l'hôte." });
    }
    expect(await b.send("host:kick", { playerId: ids[0]!.playerId })).toMatchObject({ ok: false });
    expect(await b.send("music:ended", { trackId: "x" })).toMatchObject({ ok: false, error: "Réservé à la télé." });
    expect(await b.send("player:resume", { code, playerId: ids[0]!.playerId, token: "faux" })).toMatchObject({ ok: false });
    expect(await b.send("game:answer", { round: "1" })).toMatchObject({ ok: false });
    expect(await b.send("inconnu")).toMatchObject({ ok: false, error: "Message inconnu." });

    // Jeu : un téléphone se verrouille puis revient avec sa place et son score.
    expect(await tv.send("host:setHost", { playerId: ids[0]!.playerId })).toMatchObject({ ok: true });
    expect(await a.send("game:start", { type: "susceptible", adult: false })).toMatchObject({ ok: true });
    for (const phone of phones) {
      expect(await phone.send("game:answer", { round: 1, value: ids[1]!.playerId })).toMatchObject({ ok: true });
    }
    await wait();
    expect(tv.state.view!.game!.phase).toBe("reveal");
    c.socket.disconnect();
    await wait();
    expect(tv.state.view!.players[2]!.connected).toBe(false);
    const back = client();
    expect(await back.send("player:resume", { code, ...ids[2]! })).toMatchObject({ ok: true });
    await wait();
    expect(back.state.view!.players[2]).toMatchObject({ pseudo: "J2", score: 1, connected: true });

    // Musique puis télé rechargée.
    expect(await a.send("music:add", { url: "https://youtu.be/dQw4w9WgXcQ" })).toMatchObject({ ok: true });
    tv.socket.disconnect();
    const tv2 = client();
    expect(await tv2.send("tv:watch", { code, hostKey })).toMatchObject({ ok: true, isHost: true });
    await wait();
    expect(tv2.state.view!.current!.videoId).toBe("dQw4w9WgXcQ");
    expect(tv2.state.view!.game).not.toBeNull();

    // Départ de l'hôte, expulsion, fermeture.
    expect(await a.send("player:leave")).toMatchObject({ ok: true });
    await wait();
    expect(tv2.state.view!.players.find((p) => p.isHost)!.pseudo).toBe("J1");
    expect(await b.send("host:kick", { playerId: ids[2]!.playerId })).toMatchObject({ ok: true });
    await wait();
    expect(back.state.events).toContain("kicked");
    expect(await b.send("host:close")).toMatchObject({ ok: true });
    await wait();
    expect(tv2.state.events).toContain("closed");
    expect(await client().send("room:peek", { code })).toMatchObject({ ok: false, reason: "not_found" });
  });

  it("freine le spam", async () => {
    const phone = client();
    const answers = await Promise.all(Array.from({ length: 20 }, () => phone.send("player:leave")));
    expect(answers.some((a) => a.error === "Trop d'actions, doucement !")).toBe(true);
  });
});
