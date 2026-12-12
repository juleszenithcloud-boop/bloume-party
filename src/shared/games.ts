export const GAME_TYPES = ["susceptible", "prefer", "quiz", "vraifaux", "jamais", "estimation", "punchline", "bombe", "tape"] as const;
export type GameType = (typeof GAME_TYPES)[number];

export const ANSWER_MAX = 80;
export const REACTIONS = ["😂", "🔥", "❤️", "😱", "💩", "🍑"] as const;
export const SOUNDS = { klaxon: "📯", bravo: "👏", trombone: "🎺", boum: "💥" } as const;
export type Fx = { emoji?: string; sound?: keyof typeof SOUNDS; from: string };

export const GAMES: Record<GameType, { icon: string; name: string; rule: string; rounds: number; adult: boolean }> = {
  susceptible: { icon: "👉", name: "Qui est le plus susceptible…", rule: "Vote secret. 1 point si tu votes comme la majorité.", rounds: 10, adult: true },
  prefer: { icon: "⚖️", name: "Tu préfères ?", rule: "Choisis ton camp. 1 point si tu es dans la majorité.", rounds: 10, adult: true },
  punchline: { icon: "✍️", name: "La meilleure réplique", rule: "Écris une réponse, puis vote. 1 point par voix reçue.", rounds: 5, adult: true },
  jamais: { icon: "🙈", name: "Je n’ai jamais", rule: "Avoue ! 1 point pour chaque « J’ai déjà ».", rounds: 10, adult: true },
  quiz: { icon: "🧠", name: "Quiz", rule: "4 réponses, 1 point si c’est juste.", rounds: 10, adult: false },
  vraifaux: { icon: "✅", name: "Vrai ou faux", rule: "1 point par bonne réponse.", rounds: 10, adult: false },
  estimation: { icon: "🎯", name: "Au plus proche", rule: "Devine un nombre. 1 point au plus proche.", rounds: 8, adult: false },
  bombe: { icon: "💣", name: "La Bombe", rule: "Donne un mot à voix haute puis passe-la. Ne la garde pas !", rounds: 5, adult: false },
  tape: { icon: "👆", name: "Tape frénétique", rule: "Tape le plus vite possible pendant 10 s. 3, 2 et 1 points.", rounds: 3, adult: false },
};
