"use client";

import { E } from "@/components/E";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PairTv({ onPair }: { onPair: (pairCode: string) => unknown }) {
  const [code, setCode] = useState("");
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 6) void onPair(code);
      }}
    >
      <label htmlFor="pair" className="font-semibold"><E>📺 Connecter une télé (code affiché à l’écran)</E></label>
      <div className="flex gap-2">
        <Input id="pair" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="off" placeholder="123456" className="h-12 text-center text-2xl font-black tracking-[0.3em] md:text-2xl" />
        <Button type="submit" variant="outline" className="h-12" disabled={code.length !== 6}>Connecter</Button>
      </div>
    </form>
  );
}
