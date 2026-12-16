"use client";

import { E } from "@/components/E";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { HomeLink, Notice, Screen } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hostKey, identity, request, type Identity } from "@/lib/client";
import { cn } from "@/lib/utils";
import { AVATARS, PSEUDO_MAX, type Avatar } from "@/shared/constants";

export function JoinScreen({ code }: { code: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "form" | string>("loading");
  const [saved, setSaved] = useState<Identity | null>(null);
  const [pseudo, setPseudo] = useState("");
  const [avatar, setAvatar] = useState<Avatar>(AVATARS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (identity.tab(code)) return router.replace(`/play/${code}`);
    setSaved(identity.saved(code));
    setAvatar(AVATARS[Math.floor(Math.random() * AVATARS.length)]!);
    const socket = io();
    // Une réponse arrivée après le démontage (double effet en développement) est ignorée.
    let cancelled = false;
    void request(socket, "room:peek", { code }).then((ack) => {
      socket.disconnect();
      if (cancelled) return;
      if (!ack.ok) setStatus(ack.error);
      else setStatus(ack.full && !identity.saved(code) ? "Ce salon est plein." : "form");
    });
    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [code, router]);

  async function join() {
    setBusy(true);
    setError(null);
    const socket = io();
    const ack = await request(socket, "player:join", { code, pseudo, avatar, hostKey: hostKey.get(code) });
    if (!ack.ok) {
      socket.disconnect();
      setError(ack.error);
      setBusy(false);
      return;
    }
    identity.save(code, { playerId: ack.playerId, token: ack.token, pseudo: pseudo.trim() });
    socket.disconnect();
    router.replace(`/play/${code}`);
  }

  if (status === "loading") return <Screen title="Un instant…" />;
  if (status !== "form") {
    return (
      <Screen title={status}>
        <HomeLink />
      </Screen>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 p-5">
      <Notice text={error} />
      <h1 className="wordmark py-2 text-center text-4xl font-black">Salon {code}</h1>
      {saved && (
        <Button
          size="lg"
          variant="outline"
          onClick={() => {
            identity.save(code, saved);
            router.replace(`/play/${code}`);
          }}
        >
          Reprendre ma place ({saved.pseudo})
        </Button>
      )}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void join();
        }}
      >
        <label htmlFor="pseudo" className="font-semibold">Ton pseudo</label>
        <Input id="pseudo" value={pseudo} maxLength={PSEUDO_MAX} onChange={(e) => setPseudo(e.target.value)} autoComplete="off" className="h-14 text-xl md:text-xl" />
        <fieldset>
          <legend className="mb-2 font-semibold">Ton avatar</legend>
          <div className="grid grid-cols-6 gap-2">
            {AVATARS.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={a === avatar}
                onClick={() => setAvatar(a)}
                className={cn("aspect-square min-h-11 rounded-xl border-2 bg-card text-2xl transition-transform", a === avatar && "scale-110 border-white bg-[linear-gradient(135deg,#7a3cff,#ff5fd2)]")}
              >
                <E>{a}</E>
              </button>
            ))}
          </div>
        </fieldset>
        <Button size="lg" type="submit" disabled={busy || !pseudo.trim()} className="sticky bottom-4 h-16 text-xl font-bold">
          C’est parti !
        </Button>
      </form>
    </main>
  );
}
