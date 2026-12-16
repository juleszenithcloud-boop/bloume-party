"use client";

import { E } from "@/components/E";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HomeLink, Notice, Screen } from "@/components/common";
import { PairTv } from "@/components/PairTv";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { hostKey, identity, request, useRoom } from "@/lib/client";
import { GameTab } from "./GameTab";
import { MusicTab } from "./MusicTab";
import { Reactions } from "./Reactions";
import { SoundBoard } from "./SoundBoard";
import { RankingTab } from "./RankingTab";

export function PlayScreen({ code }: { code: string }) {
  const router = useRouter();
  const [tab, setTab] = useState("music");
  const { view, online, failure, ended, notice, send } = useRoom(async (socket) => {
    const me = identity.tab(code) ?? identity.saved(code);
    if (!me) {
      router.replace(`/join/${code}`);
      return null;
    }
    identity.save(code, me);
    const ack = await request(socket, "player:resume", { code, playerId: me.playerId, token: me.token, hostKey: hostKey.get(code) });
    return ack.ok ? null : ack;
  });

  useEffect(() => {
    if (ended === "kicked") identity.clear(code);
    if (failure?.reason === "unauthorized") {
      identity.clear(code);
      router.replace(`/join/${code}`);
    }
  }, [ended, failure, code, router]);

  // Bascule sur l'onglet Jeux quand une partie démarre.
  const playing = !!view?.game;
  useEffect(() => {
    if (playing) setTab("game");
  }, [playing]);

  if (ended || failure?.reason === "not_found") {
    const title = ended === "kicked" ? "L’hôte t’a retiré du salon." : ended === "closed" ? "Le salon est fermé." : failure!.error;
    return (
      <Screen title={title}>
        <HomeLink />
      </Screen>
    );
  }
  const me = view?.players.find((p) => p.id === view.me);
  if (!view || !me) return <Screen title="Connexion…" />;

  return (
    <main className="mx-auto max-w-md pb-24">
      <Notice text={notice} />
      <header className="glass rise m-3 flex items-center gap-3 rounded-3xl p-3">
        <span className="grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-[#7a3cff] to-[#ff5fd2] text-4xl"><E>{me.avatar}</E></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xl font-bold">{me.pseudo}</p>
          <p className="text-sm text-muted-foreground">
            Salon {code}
            {view.isHost && <E> · 👑 Hôte</E>}
          </p>
        </div>
        <p className="text-right text-2xl font-black text-pink">{me.score} {me.score > 1 ? "pts" : "pt"}</p>
      </header>
      {!online && <p className="bg-destructive p-2 text-center font-semibold">Reconnexion…</p>}
      <Reactions send={send} />
      {view.isHost && !view.game && tab === "music" && (
        <div className="px-4 pb-3">
          <PairTv onPair={(pairCode) => send("tv:pair", { pairCode })} />
        </div>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="px-4">
          <TabsContent value="music">
            <MusicTab view={view} send={send} />
          </TabsContent>
          <TabsContent value="game">
            <GameTab view={view} send={send} />
          </TabsContent>
          <TabsContent value="sounds">
            <SoundBoard send={send} />
          </TabsContent>
          <TabsContent value="ranking">
            <RankingTab view={view} send={send} onLeave={() => {
              void send("player:leave", {}).then((ok) => {
                if (!ok) return;
                identity.clear(code);
                router.replace("/");
              });
            }} />
          </TabsContent>
        </div>
        <TabsList className="fixed inset-x-0 bottom-0 z-40 mx-auto h-20! w-full max-w-md rounded-none border-t blurred p-2">
          {[["music", "🎵", "Musique"], ["game", "🎲", "Jeux"], ["sounds", "🔊", "Sons"], ["ranking", "🏆", "Scores"]].map(([value, icon, label]) => (
            <TabsTrigger key={value} value={value!} className="h-full flex-col gap-0 text-base rounded-2xl data-[state=active]:bg-[linear-gradient(135deg,#7a3cff,#e2269a)]! data-[state=active]:text-white! border-0! shadow-none!">
              <span aria-hidden className="text-xl"><E>{icon}</E></span>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </main>
  );
}
