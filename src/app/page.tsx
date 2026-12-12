"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { io } from "socket.io-client";
import { Notice } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hostKey, request } from "@/lib/client";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      <div>
        <h1 className="neon text-6xl font-black tracking-tight">Bloume Party</h1>
        <p className="mt-3 text-lg text-muted-foreground">La télé affiche le salon, les téléphones sont les manettes.</p>
      </div>
      <Button size="lg" className="glow h-16 text-xl font-bold" onClick={create} disabled={busy}>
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
    </main>
  );
}
