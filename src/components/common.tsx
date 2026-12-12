"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function Screen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="neon text-3xl font-black">{title}</h1>
      {children}
    </main>
  );
}

export function HomeLink() {
  return (
    <Button asChild size="lg" className="w-full">
      <Link href="/">Retour à l’accueil</Link>
    </Button>
  );
}

export function Notice({ text }: { text: string | null }) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3">
      {text && <p className="animate-pop rounded-xl bg-destructive px-4 py-3 font-semibold text-white">{text}</p>}
    </div>
  );
}

/** Demande un second appui avant une action irréversible. */
export function ConfirmButton({
  children,
  onConfirm,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onClick"> & { onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <Button
      variant="outline"
      {...props}
      onClick={() => {
        if (armed) onConfirm();
        setArmed(!armed);
      }}
    >
      {armed ? "Confirmer ?" : children}
    </Button>
  );
}
