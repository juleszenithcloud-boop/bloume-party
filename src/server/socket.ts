import { randomInt, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import type { Server, Socket } from "socket.io";
import { MAX_PLAYERS } from "@/shared/constants";
import { messages, type Ack, type MessageData, type MessageName } from "@/shared/protocol";
import { clientIp, joinBaseUrl } from "./net";
import { RateLimiter } from "./rateLimit";
import * as game from "./rooms/game";
import * as music from "./rooms/music";
import * as rooms from "./rooms/room";
import type { RoomStore } from "./rooms/store";
import { RoomError, type Room } from "./rooms/types";
import { roomView } from "./rooms/view";
import { fetchVideoInfo, parseVideoId } from "./youtube";

const MAX_ROOMS = 100;

/** Identité d'une connexion, décidée par le serveur uniquement. */
interface Session {
  code?: string;
  playerId?: string;
  /** La connexion a présenté la clé du créateur du salon. */
  owner?: boolean;
}

type Handlers = { [K in MessageName]: (socket: Socket, data: MessageData[K]) => object | void | Promise<object | void> };

class Refused extends Error {
  constructor(
    message: string,
    readonly reason: "not_found" | "unauthorized",
  ) {
    super(message);
  }
}

const sameSecret = (a: string, b: string) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

export function attachSockets(io: Server, store: RoomStore, port: number, getVideo = fetchVideoInfo) {
  const actions = new RateLimiter(12, 3);
  const creations = new RateLimiter(5, 1 / 12);
  const joins = new RateLimiter(30, 0.5);
  const additions = new RateLimiter(5, 0.2);
  const effects = new RateLimiter(4, 1);

  /** Télés en attente : code affiché à l'écran -> connexion. */
  const waiting = new Map<string, string>();
  const forget = (id: string) => waiting.forEach((value, key) => value === id && waiting.delete(key));

  function newRoom(socket: Socket) {
    if (!creations.allow(ip(socket))) throw new RoomError("Trop de salons créés, patiente un peu.");
    if (store.all().length >= MAX_ROOMS) throw new RoomError("Trop de salons ouverts.");
    const room = rooms.createRoom(rooms.generateCode((c) => !!store.get(c)), Date.now());
    store.set(room);
    return room;
  }

  const session = (socket: Socket) => socket.data as Session;
  const channel = (code: string) => `room:${code}`;
  const members = (code: string) =>
    [...(io.sockets.adapter.rooms.get(channel(code)) ?? [])].flatMap((id) => io.sockets.sockets.get(id) ?? []);

  const isHost = (room: Room, s: Session) => s.owner === true || (!!s.playerId && s.playerId === room.hostPlayerId);

  function broadcast(room: Room) {
    const now = Date.now();
    for (const socket of members(room.code)) {
      const s = session(socket);
      socket.emit("state", roomView(room, s.playerId ?? null, isHost(room, s), now));
    }
  }

  function findRoom(code: string | undefined): Room {
    const room = code ? store.get(code) : undefined;
    if (!room) throw new Refused("Ce salon n'existe pas (ou plus).", "not_found");
    return room;
  }

  function asPlayer(socket: Socket) {
    const room = findRoom(session(socket).code);
    const player = room.players.get(session(socket).playerId ?? "");
    if (!player) throw new Refused("Tu ne fais plus partie de ce salon.", "unauthorized");
    return { room, player };
  }

  function asHost(socket: Socket) {
    const room = findRoom(session(socket).code);
    if (!isHost(room, session(socket))) throw new Refused("Réservé à l'hôte.", "unauthorized");
    return room;
  }

  /** Seul l'écran qui a créé le salon pilote le lecteur. */
  function asScreen(socket: Socket) {
    const room = findRoom(session(socket).code);
    if (!session(socket).owner || session(socket).playerId) throw new Refused("Réservé à la télé.", "unauthorized");
    return room;
  }

  function detach(socket: Socket) {
    const { code } = session(socket);
    if (code) void socket.leave(channel(code));
    socket.data = {};
  }

  /** Détache la connexion de son salon et met à jour la présence. */
  function leave(socket: Socket) {
    const { code, playerId } = session(socket);
    detach(socket);
    const room = code ? store.get(code) : undefined;
    if (!room) return;
    const player = playerId ? room.players.get(playerId) : undefined;
    if (player) {
      player.connections = Math.max(0, player.connections - 1);
      if (player.connections === 0) player.disconnectedAt = Date.now();
    }
    broadcast(room);
  }

  function enter(socket: Socket, room: Room, playerId: string | undefined, hostKey: string | undefined) {
    leave(socket);
    const owner = !!hostKey && sameSecret(hostKey, room.hostKey);
    socket.data = { code: room.code, playerId, owner } satisfies Session;
    void socket.join(channel(room.code));
    const player = playerId ? room.players.get(playerId) : undefined;
    if (player) {
      player.connections += 1;
      player.disconnectedAt = null;
      // Le créateur qui joue depuis le même appareil devient le joueur hôte.
      if (owner && !room.hostPlayerId) room.hostPlayerId = player.id;
    }
    return owner;
  }

  function evict(room: Room, playerId: string, event?: "kicked") {
    for (const socket of members(room.code)) {
      if (session(socket).playerId !== playerId) continue;
      if (event) socket.emit(event);
      detach(socket);
    }
    rooms.removePlayer(room, playerId);
    game.tick(room, Date.now());
    broadcast(room);
  }

  function closeRoom(room: Room) {
    for (const socket of members(room.code)) {
      socket.emit("closed");
      detach(socket);
    }
    store.delete(room.code);
  }

  const trustProxy = process.env.TRUST_PROXY === "1";
  const ip = (socket: Socket) => clientIp(socket.handshake.headers, socket.handshake.address, trustProxy);

  function skip(room: Room, trackId: string) {
    if (music.finishTrack(room, trackId)) broadcast(room);
  }

  const handlers: Handlers = {
    "room:create": (socket) => {
      const room = newRoom(socket);
      return { code: room.code, hostKey: room.hostKey };
    },
    "tv:open": (socket) => {
      if (!joins.allow(ip(socket))) throw new RoomError("Trop de tentatives, patiente un peu.");
      forget(socket.id);
      if (waiting.size >= MAX_ROOMS) throw new RoomError("Trop de télés en attente.");
      let pairCode: string;
      do pairCode = String(randomInt(1_000_000)).padStart(6, "0");
      while (waiting.has(pairCode));
      waiting.set(pairCode, socket.id);
      return { pairCode };
    },
    // Depuis un salon : seul l'hôte y relie la télé. Sinon on crée un salon pour elle.
    "tv:pair": (socket, { pairCode }) => {
      if (!joins.allow(ip(socket))) throw new RoomError("Trop de tentatives, patiente un peu.");
      const current = session(socket).code ? asHost(socket) : undefined;
      const tv = io.sockets.sockets.get(waiting.get(pairCode) ?? "");
      if (!tv) throw new RoomError("Code télé inconnu. Vérifie l'écran.");
      const room = current ?? newRoom(socket);
      waiting.delete(pairCode);
      tv.emit("paired", { code: room.code, hostKey: room.hostKey });
      return current ? { code: room.code } : { code: room.code, hostKey: room.hostKey };
    },
    "room:peek": (socket, { code }) => {
      if (!joins.allow(ip(socket))) throw new RoomError("Trop de tentatives, patiente un peu.");
      return { full: findRoom(code).players.size >= MAX_PLAYERS };
    },
    "tv:watch": async (socket, { code, hostKey }) => {
      const room = findRoom(code);
      const owner = enter(socket, room, undefined, hostKey);
      broadcast(room);
      const joinUrl = `${joinBaseUrl(socket.handshake.headers, port, trustProxy)}/join/${room.code}`;
      const qr = await QRCode.toDataURL(joinUrl, { margin: 1, width: 600 });
      return { isHost: owner, joinUrl, qr };
    },
    "player:join": (socket, { code, pseudo, avatar, hostKey }) => {
      if (!joins.allow(ip(socket))) throw new RoomError("Trop de tentatives, patiente un peu.");
      const room = findRoom(code);
      const player = rooms.addPlayer(room, pseudo, avatar);
      enter(socket, room, player.id, hostKey);
      broadcast(room);
      return { playerId: player.id, token: player.token };
    },
    "player:resume": (socket, { code, playerId, token, hostKey }) => {
      const room = findRoom(code);
      const player = room.players.get(playerId);
      if (!player || !sameSecret(token, player.token)) throw new Refused("Ta place n'existe plus.", "unauthorized");
      enter(socket, room, player.id, hostKey);
      broadcast(room);
    },
    "player:leave": (socket) => {
      const { room, player } = asPlayer(socket);
      if (room.hostPlayerId === player.id) rooms.transferHost(room, player.id);
      evict(room, player.id);
    },
    "host:kick": (socket, { playerId }) => {
      const room = asHost(socket);
      if (playerId === session(socket).playerId) throw new RoomError("Tu ne peux pas t'expulser.");
      if (!room.players.has(playerId)) throw new RoomError("Joueur inconnu.");
      evict(room, playerId, "kicked");
    },
    "host:setHost": (socket, { playerId }) => {
      const room = asHost(socket);
      if (!room.players.has(playerId)) throw new RoomError("Joueur inconnu.");
      room.hostPlayerId = playerId;
      broadcast(room);
    },
    "host:close": (socket) => closeRoom(asHost(socket)),
    "music:add": async (socket, { url }) => {
      const { room, player } = asPlayer(socket);
      const videoId = parseVideoId(url);
      if (!videoId) throw new RoomError("Colle un lien YouTube valide.");
      music.assertCanAdd(room, player.id, videoId);
      if (!additions.allow(player.id)) throw new RoomError("Doucement ! Attends quelques secondes.");
      const info = await getVideo(videoId);
      // Le salon a pu changer pendant l'appel : addTrack revérifie tout.
      if (store.get(room.code) !== room) return;
      music.addTrack(room, player.id, info);
      broadcast(room);
    },
    "music:vote": (socket, { trackId, value }) => {
      const { room, player } = asPlayer(socket);
      music.voteTrack(room, player.id, trackId, value);
      broadcast(room);
    },
    "music:skip": (socket, { trackId }) => skip(asHost(socket), trackId),
    "music:ended": (socket, { trackId }) => skip(asScreen(socket), trackId),
    "music:error": (socket, { trackId }) => skip(asScreen(socket), trackId),
    "fx:send": (socket, { emoji, sound }) => {
      const { room, player } = asPlayer(socket);
      if (!effects.allow(player.id)) throw new RoomError("Doucement avec les effets !");
      io.to(channel(room.code)).emit("fx", { emoji, sound, from: player.pseudo });
    },
    "game:start": (socket, { type, adult, teams }) => {
      const room = asHost(socket);
      game.startGame(room, type, adult, Date.now(), undefined, teams);
      broadcast(room);
    },
    "game:stop": (socket) => {
      const room = asHost(socket);
      room.game = null;
      broadcast(room);
    },
    "game:next": (socket) => {
      const room = asHost(socket);
      const now = Date.now();
      if (room.game?.phase === "reveal") game.nextRound(room, now);
      else game.advance(room, now);
      broadcast(room);
    },
    "game:draw": (socket, { round, strokes, clear }) => {
      const { room, player } = asPlayer(socket);
      game.draw(room, player.id, round, strokes, !!clear);
      broadcast(room);
    },
    "game:answer": (socket, { round, value }) => {
      const { room, player } = asPlayer(socket);
      const now = Date.now();
      game.answer(room, player.id, round, value, now);
      game.tick(room, now);
      broadcast(room);
    },
  };

  io.on("connection", (socket) => {
    socket.onAny(async (name: string, payload: unknown, ack?: unknown) => {
      const reply = typeof ack === "function" ? (ack as (r: Ack) => void) : () => {};
      if (!Object.hasOwn(messages, name)) return reply({ ok: false, error: "Message inconnu." });
      const message = name as MessageName;
      if (!actions.allow(socket.id)) return reply({ ok: false, error: "Trop d'actions, doucement !" });
      const parsed = messages[message].safeParse(payload);
      if (!parsed.success) return reply({ ok: false, error: parsed.error.issues[0]?.message ?? "Message invalide." });
      try {
        const handler = handlers[message] as (s: Socket, d: unknown) => unknown;
        const result = await handler(socket, parsed.data);
        const { code } = session(socket);
        const room = code ? store.get(code) : undefined;
        if (room) room.lastActivity = Date.now();
        reply({ ok: true, ...(result as object | undefined) });
      } catch (error) {
        if (error instanceof Refused) return reply({ ok: false, error: error.message, reason: error.reason });
        if (error instanceof RoomError) return reply({ ok: false, error: error.message });
        console.error(error);
        reply({ ok: false, error: "Erreur du serveur." });
      }
    });
    socket.on("disconnect", () => {
      forget(socket.id);
      leave(socket);
    });
  });

  // Échéances du jeu, départ de l'hôte et salons inactifs.
  const clock = setInterval(() => {
    const now = Date.now();
    for (const room of store.all()) {
      if (rooms.isExpired(room, now)) {
        closeRoom(room);
        continue;
      }
      const hostChanged = rooms.expireHost(room, now);
      if (game.tick(room, now) || hostChanged) broadcast(room);
    }
  }, 250);
  const pruning = setInterval(() => [actions, creations, joins, additions, effects].forEach((l) => l.prune()), 60_000);

  return () => {
    clearInterval(clock);
    clearInterval(pruning);
  };
}
