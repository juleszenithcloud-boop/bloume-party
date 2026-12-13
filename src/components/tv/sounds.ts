import type { SoundName } from "@/shared/sounds";

let audio: AudioContext | null = null;

/** Note qui glisse d'une fréquence à l'autre. */
type Tone = (type: OscillatorType, from: number, to: number, start: number, length: number, volume?: number) => void;
/** Souffle filtré, pour les percussions et les explosions. */
type Noise = (start: number, length: number, filter: BiquadFilterType, frequency: number, volume?: number) => void;

const many = (count: number, play: (i: number) => void) => Array.from({ length: count }, (_, i) => play(i));

const recipes: Record<SoundName, (tone: Tone, noise: Noise) => void> = {
  klaxon: (tone) => [0, 0.25, 0.5].forEach((t) => [440, 554].forEach((f) => tone("sawtooth", f, f, t, 0.22))),
  bravo: (_, noise) => many(45, (i) => noise(i * 0.035 + Math.random() * 0.02, 0.04, "bandpass", 900 + Math.random() * 1500, 0.5)),
  trombone: (tone) => [311, 294, 277, 220].forEach((f, i) => tone("sawtooth", f, f * 0.93, i * 0.35, i === 3 ? 0.9 : 0.33)),
  boum: (tone, noise) => {
    tone("sine", 120, 25, 0, 1.3, 0.6);
    noise(0, 1.2, "lowpass", 500, 0.8);
  },
  pet: (tone) => many(14, (i) => tone("sawtooth", 90 + Math.random() * 50, 50, i * 0.04, 0.05, 0.35)),
  buzzer: (tone) => [110, 117].forEach((f) => tone("square", f, f, 0, 0.7)),
  ding: (tone) => [1320, 2640].forEach((f) => tone("sine", f, f, 0, 1.1)),
  tada: (tone) => {
    tone("triangle", 392, 392, 0, 0.15, 0.3);
    [523, 659, 784].forEach((f) => tone("triangle", f, f, 0.17, 0.9, 0.25));
  },
  badumtss: (tone, noise) => {
    tone("sine", 180, 90, 0, 0.14, 0.5);
    tone("sine", 140, 70, 0.18, 0.14, 0.5);
    noise(0.42, 0.7, "highpass", 6000, 0.4);
  },
  criquets: (tone) => [0, 0.55, 1.1].forEach((t) => many(5, (i) => tone("sine", 4300, 4200, t + i * 0.05, 0.03, 0.12))),
  sirene: (tone) => many(3, (i) => {
    tone("sawtooth", 500, 950, i * 0.6, 0.3, 0.12);
    tone("sawtooth", 950, 500, i * 0.6 + 0.3, 0.3, 0.12);
  }),
  laser: (tone) => many(3, (i) => tone("square", 1800, 120, i * 0.18, 0.16, 0.12)),
  piece: (tone) => {
    tone("square", 988, 988, 0, 0.09, 0.12);
    tone("square", 1319, 1319, 0.09, 0.45, 0.12);
  },
  boing: (tone) => many(6, (i) => tone("sine", 120 + i * 30, 420 - i * 30, i * 0.09, 0.09, 0.4)),
  sifflet: (tone) => {
    tone("sine", 900, 2100, 0, 0.3);
    tone("sine", 1800, 2100, 0.4, 0.15);
    tone("sine", 2100, 900, 0.56, 0.35);
  },
  canard: (tone) => [0, 0.28].forEach((t) => tone("sawtooth", 750, 320, t, 0.18)),
  suspense: (tone) => [196, 196, 196, 156].forEach((f, i) => tone("sawtooth", f, f, i * 0.25, i === 3 ? 1.4 : 0.18)),
  coeur: (tone) => many(4, (i) => [0, 0.16].forEach((t) => tone("sine", 75, 40, i * 0.55 + t, 0.14, 0.7))),
  goutte: (tone) => tone("sine", 350, 1400, 0, 0.12, 0.4),
  moto: (tone) => many(40, (i) => tone("sawtooth", 60 + i * 4, 50 + i * 4, i * 0.035, 0.04, 0.25)),
  telephone: (tone) => [0, 0.7].forEach((t) => many(10, (i) => tone("square", i % 2 ? 480 : 620, i % 2 ? 480 : 620, t + i * 0.04, 0.04, 0.12))),
  fantome: (tone) => many(3, (i) => {
    tone("sine", 320, 620, i * 0.6, 0.3);
    tone("sine", 620, 300, i * 0.6 + 0.3, 0.3);
  }),
  victoire: (tone) => [523, 523, 523, 659, 784, 659, 784].forEach((f, i) => tone("square", f, f, i * 0.13, i === 6 ? 0.7 : 0.11, 0.12)),
  mort: (tone) => [392, 370, 349, 262, 196].forEach((f, i) => tone("triangle", f, f * 0.97, i * 0.22, i === 4 ? 0.9 : 0.2, 0.35)),
};

/** Bruitages synthétisés : aucun fichier son à télécharger. */
export function playSound(name: SoundName) {
  audio ??= new AudioContext();
  const ctx = audio;
  void ctx.resume();
  const output = (at: number, length: number, volume: number) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    gain.connect(ctx.destination);
    return gain;
  };
  const tone: Tone = (type, from, to, start, length, volume = 0.2) => {
    const osc = ctx.createOscillator();
    const at = ctx.currentTime + start;
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    osc.connect(output(at, length, volume));
    osc.start(at);
    osc.stop(at + length);
  };
  const noise: Noise = (start, length, filterType, frequency, volume = 0.3) => {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const at = ctx.currentTime + start;
    source.buffer = buffer;
    filter.type = filterType;
    filter.frequency.value = frequency;
    source.connect(filter).connect(output(at, length, volume));
    source.start(at);
  };
  recipes[name](tone, noise);
}
