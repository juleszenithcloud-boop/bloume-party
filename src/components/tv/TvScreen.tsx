"use client";

import { E } from "@/components/E";
import { useState } from "react";
import { ConfirmButton, HomeLink, Notice, Screen } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GamePicker } from "@/components/GamePicker";
import { hostKey, request, useRoom, type Send } from "@/lib/client";
import { cn } from "@/lib/utils";
import { MAX_PLAYERS } from "@/shared/constants";
import type { PlayerView, RoomView } from "@/shared/types";
import { useEffects } from "./effects";
import { Teams, TEAMS } from "@/components/Teams";
import { GameBoard } from "./GameBoard";
import { MusicPlayer } from "./MusicPlayer";

export function TvScreen({ code, display, autoSound }: { code: string; display?: boolean; autoSound?: boolean }) {
  const [invite, setInvite] = useState<{ qr: string; joinUrl: string; owner: boolean } | null>(null);
  const effects = useEffects();
  const { view, online, failure, ended, notice, send } = useRoom(async (socket) => {
    const ack = await request(socket, "tv:watch", { code, hostKey: hostKey.get(code) });
    if (!ack.ok) return ack;
    setInvite({ qr: ack.qr, joinUrl: ack.joinUrl, owner: ack.isHost });
    return null;
  }, effects.onFx);

  if (ended === "closed" || failure?.reason === "not_found") {
    return (
      <Screen title={ended ? "Le salon est fermé." : failure!.error}>
        <HomeLink />
      </Screen>
    );
  }
  if (!view || !invite) return <Screen title="Connexion…" />;

  return (
    <main className="grid min-h-dvh gap-[2vw] p-[2vw] lg:h-dvh lg:grid-cols-[minmax(300px,26vw)_minmax(0,1fr)] lg:overflow-hidden">
      {effects.layer}
      <Notice text={notice ?? (online ? null : "Reconnexion au serveur…")} />
      <aside className="flex min-h-0 flex-col items-center gap-[1.5vh] text-center">
        <p className="wordmark pb-1 text-[clamp(1.5rem,2.4vw,3rem)] font-black">Bloume Party</p>
        <Card className="w-full items-center gap-1 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={invite.qr} alt={`QR code pour rejoindre : ${invite.joinUrl}`} className={cn("rounded-lg", view.game ? "w-[18vh] min-w-28" : "w-[32vh] min-w-40")} />
          <p className="neon text-[clamp(3rem,6vw,7rem)] leading-none font-black tracking-[0.15em]" aria-label="Code du salon">{view.code}</p>
          <p className="text-[clamp(0.9rem,1.2vw,1.5rem)] break-all text-muted-foreground">{invite.joinUrl}</p>
        </Card>
        <MusicPlayer current={view.game?.type === "blindtest" && view.game.phase !== "podium" ? null : view.current} canPlay={invite.owner} send={send} autoSound={autoSound} />
      </aside>

      <section className="flex min-h-0 min-w-0 flex-col gap-[2vh]">
        <div className="min-h-0 flex-1 overflow-y-auto">
          {view.game ? <GameBoard view={view} game={view.game} canPlay={invite.owner} /> : <Lobby view={display ? { ...view, isHost: false } : view} send={send} />}
        </div>
        {view.game && <Teams game={view.game} className="text-[clamp(1rem,1.5vw,2rem)]" />}
        {view.game && <PlayerStrip view={view} />}
        {view.isHost && !display && <HostBar view={view} send={send} />}
      </section>
    </main>
  );
}

function Lobby({ view, send }: { view: RoomView; send: Send }) {
  return (
    <div className="flex flex-col gap-[3vh]">
      <h1 className="text-[clamp(1.8rem,3vw,3.5rem)] font-black">
        Joueurs <span className="text-pink">{view.players.length}/{MAX_PLAYERS}</span>
      </h1>
      {view.players.length === 0 ? (
        <p className="text-[clamp(1.2rem,2vw,2.5rem)] text-muted-foreground">Scanne le QR code avec ton téléphone pour entrer !</p>
      ) : (
        <ul className="flex flex-wrap gap-3">
          {view.players.map((p) => <PlayerChip key={p.id} player={p} />)}
        </ul>
      )}
      {view.isHost && (
        <>
          <h2 className="text-[clamp(1.5rem,2.2vw,2.8rem)] font-black">Les jeux</h2>
          <GamePicker view={view} send={send} className="md:grid-cols-3 2xl:grid-cols-4" />
        </>
      )}
      <h2 className="text-[clamp(1.5rem,2.2vw,2.8rem)] font-black">À suivre</h2>
      {view.queue.length === 0 ? (
        <p className="text-[clamp(1.1rem,1.6vw,2rem)] text-muted-foreground">Proposez des titres depuis l’onglet Musique.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {view.queue.slice(0, 5).map((t) => (
            <li key={t.id} className="flex items-center gap-4 rounded-xl border bg-card p-3 text-[clamp(1.1rem,1.6vw,2rem)]">
              <span className="w-14 text-center font-black text-pink">{t.score > 0 ? `+${t.score}` : t.score}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{t.title}</span>
              <span className="text-muted-foreground">{t.addedByName}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function PlayerChip({ player: p, voted, team }: { player: PlayerView; voted?: boolean; team?: 0 | 1 }) {
  return (
    <li className={cn("animate-pop flex items-center gap-2 rounded-2xl border-2 bg-card px-4 py-2 text-[clamp(1.2rem,1.8vw,2.2rem)] font-bold", voted && "border-pink", !p.connected && "opacity-45")}>
      <span><E>{p.avatar}</E></span>
      <span>{p.pseudo}</span>
      {team !== undefined && <span><E>{TEAMS[team][0]}</E></span>}
      {p.isHost && <span aria-label="hôte"><E>👑</E></span>}
      {voted && <span aria-label="a répondu"><E>✓</E></span>}
      {!p.connected && <span aria-label="absent"><E>💤</E></span>}
    </li>
  );
}

function PlayerStrip({ view }: { view: RoomView }) {
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {view.players.map((p) => <PlayerChip key={p.id} team={view.game?.teamOf[p.id]} player={p} voted={(view.game?.phase === "question" || view.game?.phase === "vote") && view.game.answered.includes(p.id)} />)}
    </ul>
  );
}

function HostBar({ view, send }: { view: RoomView; send: Send }) {
  const [manage, setManage] = useState(false);
  const game = view.game;
  return (
    <div className="flex flex-col gap-2 border-t pt-2">
      {manage && (
        <ul className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
          {view.players.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-xl border bg-card p-2">
              <span><E>{p.avatar}</E> {p.pseudo}</span>
              <ConfirmButton onConfirm={() => void send("host:kick", { playerId: p.id })}>Expulser</ConfirmButton>
              {!p.isHost && <ConfirmButton onConfirm={() => void send("host:setHost", { playerId: p.id })}>Nommer hôte</ConfirmButton>}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {game?.phase === "podium" && <Button onClick={() => send("game:start", { type: game.type, adult: game.adult, teams: !!game.teams })}>Rejouer</Button>}
        {game && game.phase !== "podium" && (
          <Button variant="outline" onClick={() => send("game:next", {})}>{game.phase === "reveal" ? "Continuer" : "Terminer"}</Button>
        )}
        {game && <ConfirmButton onConfirm={() => void send("game:stop", {})}>{game.phase === "podium" ? "Autre jeu" : "Arrêter le jeu"}</ConfirmButton>}
        {view.current && <Button variant="outline" onClick={() => send("music:skip", { trackId: view.current!.id })}><E>⏭ Passer le titre</E></Button>}
        <Button variant="outline" aria-expanded={manage} onClick={() => setManage(!manage)}><E>👥 Joueurs</E></Button>
        <ConfirmButton onConfirm={() => void send("host:close", {})}>Fermer le salon</ConfirmButton>
      </div>
    </div>
  );
}
