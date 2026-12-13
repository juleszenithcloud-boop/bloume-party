import { E } from "@/components/E";
import type { GameView } from "@/shared/types";

export const TEAMS = [["🔴", "Équipe rouge"], ["🔵", "Équipe bleue"]] as const;

export function Teams({ game, className }: { game: GameView; className?: string }) {
  if (!game.teams) return null;
  const [red = 0, blue = 0] = game.teams;
  return (
    <div className={`flex justify-center gap-3 font-black ${className ?? ""}`}>
      {TEAMS.map(([icon, name], i) => (
        <p key={name} className="rounded-2xl bg-card px-4 py-2">
          <E>{icon}</E> {name} : {i === 0 ? red : blue}
        </p>
      ))}
      {game.phase === "podium" && (
        <p className="rounded-2xl bg-primary px-4 py-2">{red === blue ? "Égalité !" : `Victoire ${red > blue ? "rouge" : "bleue"} !`}</p>
      )}
    </div>
  );
}
