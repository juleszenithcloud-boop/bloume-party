"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { EMOJI_CODES } from "./emoji-codes";

/** Un emoji, avec son éventuel sélecteur de variante. Le groupe capturé le garde après découpage. */
const EMOJI = /((?:\p{Extended_Pictographic}|✓)️?)/u;

// iPhone, iPad et Mac ont déjà les emojis d'Apple : on les leur laisse.
const onApple = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
const never = () => () => {};

function render(text: string): ReactNode {
  return text.split(EMOJI).map((part, i) => {
    const code = part.codePointAt(0)?.toString(16);
    // Sans image (emoji tapé par un joueur, par exemple), l'appareil affiche le sien.
    if (i % 2 === 0 || !code || !EMOJI_CODES.has(code)) return part;
    // eslint-disable-next-line @next/next/no-img-element
    return <img key={i} src={`/emoji/${code}.png`} alt={part} draggable={false} className="inline-block size-[1.15em] max-w-none align-[-0.2em]" />;
  });
}

/** Remplace les emojis de ses textes par les images Fluent 3D. */
export function E({ children }: { children: ReactNode }): ReactNode {
  // Le serveur ignore l'appareil : il rend les images, le navigateur Apple les retire ensuite.
  const apple = useSyncExternalStore(never, onApple, () => false);
  if (apple) return children;
  if (typeof children === "string") return render(children);
  if (Array.isArray(children)) return children.map((child, i) => (typeof child === "string" ? <span key={i} className="contents">{render(child)}</span> : child));
  return children;
}
