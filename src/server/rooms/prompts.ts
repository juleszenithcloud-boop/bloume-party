import actionverite from "@/data/actionverite.json";
import auteur from "@/data/auteur.json";
import tabou from "@/data/tabou.json";
import bombe from "@/data/bombe.json";
import blindtest from "@/data/blindtest.json";
import anagramme from "@/data/anagramme.json";
import dessin from "@/data/dessin.json";
import emoji from "@/data/emoji.json";
import intrus from "@/data/intrus.json";
import imposteur from "@/data/imposteur.json";
import estimation from "@/data/estimation.json";
import jamais from "@/data/jamais.json";
import menteur from "@/data/menteur.json";
import onde from "@/data/onde.json";
import prefer from "@/data/prefer.json";
import punchline from "@/data/punchline.json";
import susceptible from "@/data/questions.json";
import susceptibleAdult from "@/data/susceptible-adult.json";
import quiz from "@/data/quiz.json";
import vraifaux from "@/data/vraifaux.json";
import { BAC_CATEGORIES, type GameType } from "@/shared/games";
import { questionText } from "@/shared/question";
import type { Prompt } from "./types";

const text = (value: string): Prompt => ({ text: value });
const shuffled = <T>(items: readonly T[]) => items.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

/** Lettres dans le désordre, jamais dans l'ordre d'origine. */
function scramble(word: string): string {
  const letters = [...word.toUpperCase()];
  let mixed = letters.join("");
  for (let i = 0; i < 20 && mixed === letters.join(""); i++) mixed = shuffled(letters).join("");
  return mixed;
}

/** Toutes les manches possibles d'un jeu. Le mode 18+ ajoute les questions adultes. */
export function promptsFor(type: GameType, adult: boolean): Prompt[] {
  const mix = <T>(pack: { base: T[]; adult: T[] }) => (adult ? [...pack.base, ...pack.adult] : pack.base);
  switch (type) {
    case "susceptible":
      return (adult ? [...susceptible, ...susceptibleAdult] : susceptible).map((q) => text(questionText(q)));
    case "prefer":
      return mix(prefer).map((options) => ({ text: "Tu préfères…", options }));
    case "jamais":
      return mix(jamais).map((q) => ({ text: `Je n’ai jamais ${q.replace(/^…\s*/, "")}`, options: ["🙋 J’ai déjà", "😇 Jamais"] }));
    case "actionverite":
      // Les deux choix : [action, vérité].
      return mix(actionverite).map((options) => ({ text: "Action ou Vérité ?", options }));
    case "tabou":
      return (tabou as [string, string[]][]).map(([secret, forbidden]) => ({ text: "Devinez le mot !", secret, decoy: forbidden.join(" · ") }));
    case "auteur":
      return auteur.map(text);
    case "dessin":
      return dessin.map((secret) => ({ text: "Devinez le dessin !", secret }));
    case "imposteur":
      return (imposteur as [string, string][]).map(([secret, decoy]) => ({ text: "Chacun dit un mot sur le sien… puis votez contre l’imposteur.", secret, decoy }));
    case "blindtest": {
      const songs = blindtest as [string, string, number][];
      return songs.map(([videoId, title, start]) => {
        const options = shuffled([title, ...shuffled(songs.filter((s) => s[1] !== title)).slice(0, 3).map((s) => s[1])]);
        return { text: "Quelle est cette chanson ?", options, correct: options.indexOf(title), clip: { videoId, start } };
      });
    }
    case "onde":
      return (onde as [string, string][]).map((ends) => ({ text: `${ends[0]} ↔ ${ends[1]}`, options: ends, target: Math.floor(Math.random() * 101) }));
    case "menteur":
      return (menteur as [string, string][]).map(([q, secret]) => ({ text: q, secret }));
    case "petitbac":
      return [..."ABCDFGJLMPRST"].map((letter) => ({ text: `Lettre ${letter}`, secret: letter }));
    case "emoji":
      return (emoji as [string, string][]).map(([clue, secret]) => ({ text: clue, secret }));
    case "anagramme":
      return anagramme.map((secret) => ({ text: scramble(secret).split("").join(" "), secret }));
    case "intrus":
      // Le dernier mot de chaque ligne est l'intrus.
      return intrus.map((words) => {
        const options = shuffled(words);
        return { text: "Trouve l’intrus !", options, correct: options.indexOf(words[3]!) };
      });
    case "reflexe":
      return Array.from({ length: 5 }, () => text("Tape dès que c’est vert !"));
    case "bombe":
      return bombe.map(text);
    case "tape":
      return Array.from({ length: 3 }, () => text("Tape le plus vite possible !"));
    case "punchline":
      return mix(punchline).map(text);
    case "quiz":
      return (quiz as [string, string[], number][]).map(([q, options, correct]) => ({ text: q, options, correct }));
    case "vraifaux":
      return (vraifaux as [string, boolean][]).map(([q, truth]) => ({ text: q, options: ["Vrai", "Faux"], correct: truth ? 0 : 1 }));
    case "estimation":
      return (estimation as [string, number][]).map(([q, target]) => ({ text: q, target }));
  }
}

/** En mode 18+, au moins la moitié des manches viennent du paquet adulte. */
export function drawPrompts(type: GameType, adult: boolean, count: number, shuffle: <T>(items: readonly T[]) => T[]): Prompt[] {
  const base = promptsFor(type, false);
  if (!adult) return shuffle(base).slice(0, count);
  const known = new Set(base.map((p) => JSON.stringify(p)));
  const extra = shuffle(promptsFor(type, true).filter((p) => !known.has(JSON.stringify(p)))).slice(0, Math.ceil(count / 2));
  return shuffle([...extra, ...shuffle(base).slice(0, count - extra.length)]);
}
