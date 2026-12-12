"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { AckFor, Failure, MessageInput, MessageName } from "@/shared/protocol";
import type { Fx } from "@/shared/games";
import type { RoomView } from "@/shared/types";

export function request<K extends MessageName>(socket: Socket, name: K, data: MessageInput[K]): Promise<AckFor<K>> {
  return new Promise((resolve) => {
    socket.timeout(10_000).emit(name, data, (timeout: Error | null, ack: AckFor<K>) => {
      resolve(timeout ? ({ ok: false, error: "Pas de réponse du serveur." } as Failure as AckFor<K>) : ack);
    });
  });
}

export interface Identity {
  playerId: string;
  token: string;
  pseudo: string;
}

// sessionStorage distingue les onglets d'un même navigateur ; localStorage survit à leur fermeture.
const playerKey = (code: string) => `bp:player:${code}`;
const parse = (raw: string | null) => (raw ? (JSON.parse(raw) as Identity) : null);

export const identity = {
  tab: (code: string) => parse(sessionStorage.getItem(playerKey(code))),
  saved: (code: string) => parse(localStorage.getItem(playerKey(code))),
  save(code: string, value: Identity) {
    sessionStorage.setItem(playerKey(code), JSON.stringify(value));
    localStorage.setItem(playerKey(code), JSON.stringify(value));
  },
  clear(code: string) {
    const current = identity.tab(code);
    sessionStorage.removeItem(playerKey(code));
    if (identity.saved(code)?.playerId === current?.playerId) localStorage.removeItem(playerKey(code));
  },
};

export const hostKey = {
  get: (code: string) => localStorage.getItem(`bp:host:${code}`) ?? undefined,
  set: (code: string, key: string) => localStorage.setItem(`bp:host:${code}`, key),
};

/** Connexion à un salon : se réauthentifie à chaque reconnexion et suit l'état envoyé par le serveur. */
export function useRoom(authenticate: (socket: Socket) => Promise<Failure | null>, onFx?: (fx: Fx) => void) {
  const fx = useRef(onFx);
  fx.current = onFx;
  const [view, setView] = useState<RoomView | null>(null);
  const [online, setOnline] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [ended, setEnded] = useState<"kicked" | "closed" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const auth = useRef(authenticate);
  auth.current = authenticate;

  useEffect(() => {
    const socket = io({ transports: ["websocket", "polling"] });
    socketRef.current = socket;
    let retry: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const join = async () => {
      const result = await auth.current(socket);
      if (cancelled) return;
      setFailure(result);
      // Erreur passagère (réseau, limite) : on réessaie.
      if (result && !result.reason) retry = setTimeout(join, 3000);
      else setOnline(true);
    };
    socket.on("connect", join);
    socket.on("disconnect", () => {
      clearTimeout(retry);
      setOnline(false);
    });
    socket.on("state", (next: RoomView) => setView(next));
    socket.on("fx", (value: Fx) => fx.current?.(value));
    socket.on("kicked", () => setEnded("kicked"));
    socket.on("closed", () => setEnded("closed"));
    // Au réveil d'un téléphone verrouillé, on n'attend pas le prochain essai automatique.
    const wake = () => {
      if (document.visibilityState === "visible" && !socket.connected) socket.connect();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      cancelled = true;
      clearTimeout(retry);
      document.removeEventListener("visibilitychange", wake);
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  /** Envoie une action et affiche l'éventuel refus du serveur. */
  const send = useCallback(async <K extends MessageName>(name: K, data: MessageInput[K]) => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setNotice("Connexion perdue, patiente…");
      return false;
    }
    const ack = await request(socket, name, data);
    if (!ack.ok) setNotice(ack.error);
    return ack.ok;
  }, []);

  return { view, online, failure, ended, notice, send };
}

export type Send = ReturnType<typeof useRoom>["send"];

/** Secondes restantes, calculées à partir du délai envoyé par le serveur. */
export function useCountdown(remainingMs: number) {
  const [seconds, setSeconds] = useState(Math.ceil(remainingMs / 1000));
  useEffect(() => {
    const end = Date.now() + remainingMs;
    const update = () => setSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [remainingMs]);
  return seconds;
}
