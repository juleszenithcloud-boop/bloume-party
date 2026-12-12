"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { Screen } from "@/components/common";
import { hostKey, request } from "@/lib/client";

/** Écran télé en attente : un téléphone saisit le code, la télé ouvre le salon. */
export default function TvPairing() {
  const router = useRouter();
  const [pairCode, setPairCode] = useState<string | null>(null);

  useEffect(() => {
    const socket = io();
    let retry: ReturnType<typeof setTimeout>;
    const open = async () => {
      clearTimeout(retry);
      const ack = await request(socket, "tv:open", {});
      if (ack.ok) setPairCode(ack.pairCode);
      else retry = setTimeout(open, 3000);
    };
    socket.on("connect", open);
    socket.on("disconnect", () => setPairCode(null));
    socket.on("paired", ({ code, hostKey: key }: { code: string; hostKey: string }) => {
      hostKey.set(code, key);
      router.replace(`/tv/${code}?ecran=tv`);
    });
    return () => {
      clearTimeout(retry);
      socket.disconnect();
    };
  }, [router]);

  return (
    <Screen title={pairCode ? "Connecte ton téléphone" : "Connexion…"}>
      {pairCode && (
        <>
          <p className="neon text-[clamp(3.5rem,14vw,12rem)] font-black tracking-[0.15em]">{pairCode}</p>
          <p className="text-xl text-muted-foreground">Sur ton téléphone : ouvre Bloume Party puis « Connecter une télé ».</p>
        </>
      )}
    </Screen>
  );
}
