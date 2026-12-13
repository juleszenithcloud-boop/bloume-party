/** Boutons de la soundboard : icône et libellé. Les sons sont synthétisés dans components/tv/sounds.ts. */
export const SOUNDS = {
  klaxon: ["📯", "Klaxon"],
  bravo: ["👏", "Bravo"],
  trombone: ["🎺", "Fail"],
  boum: ["💥", "Boum"],
  pet: ["💨", "Prout"],
  buzzer: ["❌", "Buzzer"],
  ding: ["🔔", "Ding"],
  tada: ["🎉", "Tada"],
  badumtss: ["🥁", "Ba dum tss"],
  criquets: ["🦗", "Malaise"],
  sirene: ["🚨", "Sirène"],
  laser: ["🔫", "Laser"],
  piece: ["🪙", "Pièce"],
  boing: ["🤸", "Boing"],
  sifflet: ["😗", "Sifflet"],
  canard: ["🦆", "Coin-coin"],
  suspense: ["😨", "Suspense"],
  coeur: ["💓", "Stress"],
  goutte: ["💧", "Plop"],
  moto: ["🏍️", "Vroum"],
  telephone: ["☎️", "Allô ?"],
  fantome: ["👻", "Fantôme"],
  victoire: ["🏆", "Victoire"],
  mort: ["💀", "Game over"],
} as const;
export type SoundName = keyof typeof SOUNDS;
export const SOUND_NAMES = Object.keys(SOUNDS) as [SoundName, ...SoundName[]];
