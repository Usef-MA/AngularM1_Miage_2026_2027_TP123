import { seededRandom } from './cover-art';

/*
 * Instruments marocains synthétisés avec la WebAudio API (aucun fichier son,
 * donc aucun problème de droits). Chaque instrument est une petite recette :
 *
 * - darbouka : « doum » (grave, au centre), « tek » (aigu, au bord), « ka » (claqué étouffé) ;
 * - bendir : tambour sur cadre ; son timbre (corde sous la peau) ajoute un grésillement ;
 * - qraqeb : castagnettes en métal des Gnaoua, bruit filtré très aigu ;
 * - tbel : frappé de mains ;
 * - guembri et oud : cordes pincées, algorithme de Karplus-Strong ;
 * - ghaïta : hautbois nasillard (dent de scie filtrée + vibrato) ;
 * - youyou (zaghrouta) : cri de joie, voix aiguë modulée très vite.
 *
 * Les calculs d'échantillons sont des fonctions pures (testables) ; les
 * fonctions `play…` programment des nœuds WebAudio à une heure précise.
 */

// ---------------------------------------------------------------- Calculs purs

/**
 * Karplus-Strong : une corde pincée. On remplit une petite mémoire de bruit
 * (le « pincement »), puis on la relit en boucle en faisant la moyenne de deux
 * échantillons voisins : les aigus s'éteignent plus vite que les graves, comme
 * sur une vraie corde. La longueur de la mémoire donne la note.
 */
export function pluckBuffer(sampleRate: number, frequency: number, duration: number, damping = 0.996, seed = 1): Float32Array<ArrayBuffer> {
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const period = Math.max(2, Math.round(sampleRate / frequency));
  const random = seededRandom(seed);
  const ring = Float32Array.from({ length: period }, () => random() * 2 - 1);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const j = i % period;
    const next = ring[(j + 1) % period];
    out[i] = ring[j];
    ring[j] = damping * 0.5 * (ring[j] + next);
  }
  return out;
}

/** Bruit blanc reproductible (pour les frappes, les qraqeb et la réverbe). */
export function noiseBuffer(length: number, seed = 7): Float32Array<ArrayBuffer> {
  const random = seededRandom(seed);
  return Float32Array.from({ length }, () => random() * 2 - 1);
}

/**
 * Réponse impulsionnelle de la réverbe « Riad » : du bruit qui s'éteint
 * doucement (exponentielle), comme l'écho d'une cour intérieure carrelée.
 */
export function riadImpulse(sampleRate: number, seconds = 2.4, decay = 3, seed = 11): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const length = Math.floor(sampleRate * seconds);
  const make = (s: number) => {
    const noise = noiseBuffer(length, s);
    for (let i = 0; i < length; i++) noise[i] *= Math.pow(1 - i / length, decay);
    return noise;
  };
  return [make(seed), make(seed + 1)];
}

/**
 * Filtre DJ sur un seul bouton : à gauche passe-bas (on n'entend plus que les
 * graves), au centre rien, à droite passe-haut (on n'entend plus que les aigus).
 * x de -1 à 1 ; ±0,05 autour du centre = filtre transparent.
 */
export function djFilter(x: number): { type: BiquadFilterType; frequency: number } {
  const v = Math.max(-1, Math.min(1, x));
  if (Math.abs(v) < 0.05) return { type: 'allpass', frequency: 1000 };
  if (v < 0) return { type: 'lowpass', frequency: Math.round(20000 * Math.pow(150 / 20000, -v)) };
  return { type: 'highpass', frequency: Math.round(20 * Math.pow(6000 / 20, v)) };
}

/**
 * Crossfader « courbe de puissance constante » : au milieu, les deux côtés
 * sont à 71 % (et non 50 %), pour que le volume total ne creuse pas.
 */
export function crossfade(x: number): { track: number; table: number } {
  const v = (Math.max(-1, Math.min(1, x)) + 1) / 2;
  return { track: Math.cos((v * Math.PI) / 2), table: Math.sin((v * Math.PI) / 2) };
}

// ---------------------------------------------------------------- Instruments

export type InstrumentId =
  | 'doum' | 'tek' | 'ka' | 'bendir'
  | 'qraqeb' | 'qraqeb-roll' | 'tbel' | 'taarija'
  | 'guembri-re' | 'guembri-fa' | 'guembri-sol' | 'guembri-la'
  | 'oud-re' | 'oud-la' | 'ghaita' | 'youyou';

export type Family = 'percussion' | 'metal' | 'guembri' | 'melodie';

export interface Instrument {
  id: InstrumentId;
  label: string;
  hint: string;
  family: Family;
}

/** Les 16 pads, rangée par rangée (4 × 4). */
export const INSTRUMENTS: Instrument[] = [
  { id: 'doum', label: 'Doum', hint: 'Darbouka grave', family: 'percussion' },
  { id: 'tek', label: 'Tek', hint: 'Darbouka aigu', family: 'percussion' },
  { id: 'ka', label: 'Ka', hint: 'Darbouka claqué', family: 'percussion' },
  { id: 'bendir', label: 'Bendir', hint: 'Tambour sur cadre', family: 'percussion' },
  { id: 'qraqeb', label: 'Qraqeb', hint: 'Castagnettes gnaoua', family: 'metal' },
  { id: 'qraqeb-roll', label: 'Qraqeb ×3', hint: 'Roulement', family: 'metal' },
  { id: 'tbel', label: 'Tbel', hint: 'Frappé de mains', family: 'metal' },
  { id: 'taarija', label: 'Taarija', hint: 'Petit tambour', family: 'metal' },
  { id: 'guembri-re', label: 'Ré', hint: 'Guembri', family: 'guembri' },
  { id: 'guembri-fa', label: 'Fa', hint: 'Guembri', family: 'guembri' },
  { id: 'guembri-sol', label: 'Sol', hint: 'Guembri', family: 'guembri' },
  { id: 'guembri-la', label: 'La', hint: 'Guembri', family: 'guembri' },
  { id: 'oud-re', label: 'Oud Ré', hint: 'Luth', family: 'melodie' },
  { id: 'oud-la', label: 'Oud La', hint: 'Luth', family: 'melodie' },
  { id: 'ghaita', label: 'Ghaïta', hint: 'Hautbois', family: 'melodie' },
  { id: 'youyou', label: 'Youyou', hint: 'Zaghrouta', family: 'melodie' },
];

/** Notes du guembri (gamme pentatonique gnaoua, en Ré) et de l'oud. */
export const PITCHES: Partial<Record<InstrumentId, number>> = {
  'guembri-re': 73.42, // Ré1
  'guembri-fa': 87.31,
  'guembri-sol': 98.0,
  'guembri-la': 110.0,
  'oud-re': 293.66, // Ré3
  'oud-la': 220.0,
};

/** Le contexte WebAudio, réduit à ce dont les instruments ont besoin (facile à simuler en test). */
type Ctx = BaseAudioContext;

function envelope(ctx: Ctx, out: AudioNode, time: number, peak: number, attack: number, release: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + release);
  gain.connect(out);
  return gain;
}

/** Une peau de tambour : une sinusoïde dont la hauteur chute très vite. */
function drum(ctx: Ctx, out: AudioNode, time: number, from: number, to: number, length: number, peak: number): void {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(from, time);
  osc.frequency.exponentialRampToValueAtTime(to, time + length * 0.6);
  osc.connect(envelope(ctx, out, time, peak, 0.003, length));
  osc.start(time);
  osc.stop(time + length + 0.05);
}

/** Un coup de bruit filtré (claqué, métal, mains). */
function hit(ctx: Ctx, out: AudioNode, time: number, type: BiquadFilterType, frequency: number, q: number, length: number, peak: number, seed: number): void {
  const source = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * (length + 0.05)), ctx.sampleRate);
  buffer.copyToChannel(noiseBuffer(buffer.length, seed), 0);
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  source.connect(filter).connect(envelope(ctx, out, time, peak, 0.001, length));
  source.start(time);
}

function pluck(ctx: Ctx, out: AudioNode, time: number, frequency: number, duration: number, damping: number, brightness: number, peak: number): void {
  const source = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  buffer.copyToChannel(pluckBuffer(ctx.sampleRate, frequency, duration, damping, Math.round(frequency)), 0);
  source.buffer = buffer;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = brightness;
  const gain = ctx.createGain();
  gain.gain.value = peak;
  source.connect(tone).connect(gain).connect(out);
  source.start(time);
}

/** Joue un instrument à l'heure `time` (horloge WebAudio) vers la sortie `out`. */
export function playInstrument(ctx: Ctx, out: AudioNode, id: InstrumentId, time: number): void {
  switch (id) {
    case 'doum':
      return drum(ctx, out, time, 160, 62, 0.45, 1);
    case 'tek':
      drum(ctx, out, time, 520, 380, 0.09, 0.5);
      return hit(ctx, out, time, 'bandpass', 3800, 1.2, 0.06, 0.35, 3);
    case 'ka':
      return hit(ctx, out, time, 'bandpass', 1800, 2, 0.05, 0.6, 4);
    case 'bendir':
      drum(ctx, out, time, 120, 70, 0.6, 0.8);
      // Le timbre : une corde tendue sous la peau, qui grésille.
      return hit(ctx, out, time + 0.005, 'bandpass', 900, 0.8, 0.35, 0.25, 5);
    case 'qraqeb':
      return hit(ctx, out, time, 'highpass', 5500, 0.7, 0.07, 0.55, 6);
    case 'qraqeb-roll':
      // Le « ta-ka-tak » des Gnaoua : trois chocs rapprochés.
      [0, 0.07, 0.12].forEach((d, i) => hit(ctx, out, time + d, 'highpass', 5500 + i * 400, 0.7, 0.06, 0.5 - i * 0.08, 6 + i));
      return;
    case 'tbel':
      [0, 0.008, 0.016].forEach((d, i) => hit(ctx, out, time + d, 'bandpass', 1400, 1.5, 0.08, 0.45, 9 + i));
      return;
    case 'taarija':
      return drum(ctx, out, time, 380, 260, 0.18, 0.6);
    case 'guembri-re':
    case 'guembri-fa':
    case 'guembri-sol':
    case 'guembri-la':
      // Corde grave, son « boisé » (filtre bas) : la basse des Gnaoua.
      return pluck(ctx, out, time, PITCHES[id]!, 1.6, 0.997, 1400, 1.2);
    case 'oud-re':
    case 'oud-la':
      return pluck(ctx, out, time, PITCHES[id]!, 1.4, 0.994, 4200, 0.9);
    case 'ghaita': {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(587.33, time); // Ré4
      const vibrato = ctx.createOscillator();
      vibrato.frequency.value = 6;
      const depth = ctx.createGain();
      depth.gain.value = 8;
      vibrato.connect(depth).connect(osc.frequency);
      const nasal = ctx.createBiquadFilter();
      nasal.type = 'bandpass';
      nasal.frequency.value = 1500;
      nasal.Q.value = 3;
      osc.connect(nasal).connect(envelope(ctx, out, time, 0.35, 0.04, 0.9));
      [osc, vibrato].forEach((o) => {
        o.start(time);
        o.stop(time + 1);
      });
      return;
    }
    case 'youyou': {
      // Voix aiguë dont la hauteur oscille très vite (le mouvement de la langue).
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(950, time);
      osc.frequency.linearRampToValueAtTime(1150, time + 1.2);
      const trill = ctx.createOscillator();
      trill.frequency.value = 11;
      const depth = ctx.createGain();
      depth.gain.value = 160;
      trill.connect(depth).connect(osc.frequency);
      osc.connect(envelope(ctx, out, time, 0.28, 0.06, 1.3));
      [osc, trill].forEach((o) => {
        o.start(time);
        o.stop(time + 1.45);
      });
      return;
    }
  }
}
