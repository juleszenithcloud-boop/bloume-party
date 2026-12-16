"use client";

import { GAMES } from "@/shared/games";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { io } from "socket.io-client";
import Link from "next/link";
import { E } from "@/components/E";
import { Notice } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PairTv } from "@/components/PairTv";
import { hostKey, request } from "@/lib/client";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pair(pairCode: string) {
    setError(null);
    const socket = io();
    const ack = await request(socket, "tv:pair", { pairCode });
    socket.disconnect();
    if (!ack.ok) return setError(ack.error);
    if (ack.hostKey) hostKey.set(ack.code, ack.hostKey);
    router.push(`/join/${ack.code}`);
  }

  async function create() {
    setBusy(true);
    setError(null);
    const socket = io();
    const ack = await request(socket, "room:create", {});
    socket.disconnect();
    if (!ack.ok) {
      setError(ack.error);
      setBusy(false);
      return;
    }
    hostKey.set(ack.code, ack.hostKey);
    router.push(`/tv/${ack.code}`);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-10 p-6 text-center">
      <Notice text={error} />
      <div className="rise relative py-6">
        {["🎉", "🎤", "🎲", "🍕", "👑", "💣"].map((emoji, i) => (
          <span key={emoji} aria-hidden className="float absolute text-4xl" style={{ left: ["2%", "84%", "88%", "0%", "44%", "46%"][i], top: ["4%", "0%", "62%", "66%", "-12%", "96%"][i], animationDelay: `${i * -0.7}s` }}>
            <E>{emoji}</E>
          </span>
        ))}
        <h1 className="wordmark text-7xl font-black">Bloume<br />Party</h1>
        <p className="mt-6 text-lg text-muted-foreground">{Object.keys(GAMES).length} jeux, de la musique et zéro pitié.</p>
      </div>
      <Button size="lg" className="h-16 text-xl font-bold" onClick={create} disabled={busy}>
        Créer un salon
      </Button>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 4) router.push(`/join/${code}`);
        }}
      >
        <label htmlFor="code" className="font-semibold">Tu as un code ?</label>
        <Input
          id="code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
          placeholder="ABCD"
          autoComplete="off"
          className="h-16 text-center text-3xl font-black tracking-[0.4em] md:text-3xl"
        />
        <Button size="lg" variant="outline" type="submit" disabled={code.length !== 4}>
          Rejoindre
        </Button>
      </form>
      <PairTv onPair={pair} />
      <Link href="/tv" className="flex min-h-11 items-center justify-center text-muted-foreground underline">
        Cet écran est la télé
      </Link>
    </main>
  );
}
