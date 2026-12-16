import type { SoundName } from "./sounds";

export const GAME_TYPES = ["susceptible", "prefer", "quiz", "vraifaux", "jamais", "estimation", "punchline", "bombe", "tape", "dessin", "imposteur", "emoji", "anagramme", "intrus", "reflexe", "blindtest", "onde", "menteur", "petitbac", "actionverite", "tabou", "auteur"] as const;
export type GameType = (typeof GAME_TYPES)[number];

/** Jeux où l’on tape la réponse jusqu’à trouver. */
export const isGuessing = (type: GameType) => type === "dessin" || type === "tabou" || type === "emoji" || type === "anagramme";

export const BAC_CATEGORIES = ["Prénom", "Animal", "Pays ou ville", "Aliment"];

export const ANSWER_MAX = 80;
export const REACTIONS = ["😂", "🔥", "❤️", "😱", "💩", "🍑", "🤡", "👀", "🥵", "🤮"] as const;
export type Fx = { emoji?: string; sound?: SoundName; from: string };

export const GAMES: Record<GameType, { icon: string; name: string; rule: string; rounds: number; adult: boolean }> = {
  dessin: { icon: "🎨", name: "Dessine et devine", rule: "Un joueur dessine, les autres devinent. 2 points au plus rapide.", rounds: 6, adult: false },
  imposteur: { icon: "🕵️", name: "L’Imposteur", rule: "Un joueur a un autre mot. Démasquez-le !", rounds: 5, adult: false },
  blindtest: { icon: "🎧", name: "Blind test", rule: "La télé joue un extrait : trouve la chanson. 2 points au plus rapide.", rounds: 8, adult: false },
  onde: { icon: "📡", name: "Même longueur d’onde", rule: "Un joueur connaît la position et donne un indice à voix haute. Placez le curseur !", rounds: 6, adult: false },
  menteur: { icon: "🤥", name: "Le Menteur", rule: "Invente une fausse réponse, puis trouve la vraie. 2 points pour la vérité, 1 par joueur piégé.", rounds: 6, adult: false },
  petitbac: { icon: "📝", name: "Petit Bac", rule: "Une lettre, 4 catégories. 2 points par mot unique, 1 s’il est en double.", rounds: 5, adult: false },
  actionverite: { icon: "🔥", name: "Action ou Vérité", rule: "Chacun son tour. Les autres jugent si c’est réussi.", rounds: 10, adult: true },
  tabou: { icon: "🚫", name: "Mot interdit", rule: "Fais deviner ton mot à voix haute sans dire les mots interdits.", rounds: 8, adult: false },
  auteur: { icon: "✍️", name: "Qui a écrit ça ?", rule: "Tout le monde répond, puis devinez l’auteur d’une réponse.", rounds: 6, adult: false },
  emoji: { icon: "🎬", name: "Film en emojis", rule: "Trouve le film. 2 points au plus rapide.", rounds: 8, adult: false },
  anagramme: { icon: "🔤", name: "Anagramme", rule: "Remets les lettres dans l’ordre. 2 points au plus rapide.", rounds: 8, adult: false },
  intrus: { icon: "🔎", name: "L’intrus", rule: "1 point si tu trouves celui qui ne va pas.", rounds: 10, adult: false },
  reflexe: { icon: "🚦", name: "Réflexe", rule: "Tape dès que c’est vert. Pas avant ! 3, 2 et 1 points.", rounds: 5, adult: false },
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
