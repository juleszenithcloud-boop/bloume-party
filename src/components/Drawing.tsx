export function Drawing({ strokes, className }: { strokes: number[][]; className?: string }) {
  return (
    <svg viewBox="0 0 1000 1000" className={className} role="img" aria-label="Dessin">
      {strokes.map((s, i) => (
        // Un trait d'un seul point est doublé pour rester visible.
        <polyline key={i} points={(s.length === 2 ? [...s, ...s] : s).join(" ")} fill="none" stroke="#000" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
