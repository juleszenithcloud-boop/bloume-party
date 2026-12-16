import type { GameType } from "./games";

/** Dégradé propre à chaque jeu, repris sur sa tuile et pendant la partie. */
export const GAME_COLORS: Record<GameType, string> = {
  dessin: "linear-gradient(135deg,#ff7a18,#d4145a)",
  imposteur: "linear-gradient(135deg,#434a63,#141726)",
  susceptible: "linear-gradient(135deg,#7b2ff7,#f107a3)",
  prefer: "linear-gradient(135deg,#0061ff,#00a6c8)",
  punchline: "linear-gradient(135deg,#f7971e,#b8500c)",
  jamais: "linear-gradient(135deg,#c31432,#5b0a50)",
  quiz: "linear-gradient(135deg,#3a47d5,#00a2c7)",
  vraifaux: "linear-gradient(135deg,#0b8f5f,#4c9a2a)",
  estimation: "linear-gradient(135deg,#e52d27,#8e0e3c)",
  bombe: "linear-gradient(135deg,#f12711,#8a3a00)",
  tape: "linear-gradient(135deg,#8e2de2,#4a00e0)",
  emoji: "linear-gradient(135deg,#c2185b,#6a1b9a)",
  anagramme: "linear-gradient(135deg,#00796b,#1565c0)",
  intrus: "linear-gradient(135deg,#5e35b1,#1e88e5)",
  reflexe: "linear-gradient(135deg,#188a42,#0b5c63)",
  blindtest: "linear-gradient(135deg,#ff0844,#7b2ff7)",
  onde: "linear-gradient(135deg,#1a5fd0,#6a11cb)",
  menteur: "linear-gradient(135deg,#11806a,#3d2a8c)",
  actionverite: "linear-gradient(135deg,#d6249f,#7b2ff7)",
  tabou: "linear-gradient(135deg,#b3261e,#3b1d60)",
  auteur: "linear-gradient(135deg,#00687a,#2b32b2)",
  petitbac: "linear-gradient(135deg,#d35400,#8e2453)",
};
