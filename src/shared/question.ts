/** Assemble la phrase complète, avec l'élision : « de » devient « d’ » devant une voyelle. */
export function questionText(ending: string): string {
  const rest = ending.replace(/^…\s*/, "");
  return `Qui est le plus susceptible ${/^[aàâeéèêiîïoôuùûh]/i.test(rest) ? "d’" : "de "}${rest}`;
}
