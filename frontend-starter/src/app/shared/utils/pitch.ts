/*
 * Accordeur (Mission 10) : trouver la note jouée dans un morceau de son.
 *
 * Méthode : l'autocorrélation. Un son de guitare se répète (sa période).
 * On compare le signal avec lui-même décalé de d échantillons : quand le
 * décalage vaut exactement une période, les deux se superposent et la
 * corrélation est maximale. Fréquence = fréquence d'échantillonnage / période.
 */

const NOTE_NAMES = ['Do', 'Do#', 'Ré', 'Ré#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
/** Le La de référence : 440 Hz. */
export const A4 = 440;

/** Les 6 cordes d'une guitare en accordage standard, de la plus grave à la plus aiguë. */
export const GUITAR_STRINGS = [
  { name: 'Mi grave', note: 'Mi', octave: 2, frequency: 82.41 },
  { name: 'La', note: 'La', octave: 2, frequency: 110.0 },
  { name: 'Ré', note: 'Ré', octave: 3, frequency: 146.83 },
  { name: 'Sol', note: 'Sol', octave: 3, frequency: 196.0 },
  { name: 'Si', note: 'Si', octave: 3, frequency: 246.94 },
  { name: 'Mi aigu', note: 'Mi', octave: 4, frequency: 329.63 },
] as const;

/**
 * Fréquence fondamentale de `samples`, ou null si le son est trop faible
 * (silence) ou sans hauteur nette. Plage cherchée : 60 Hz à 1 000 Hz.
 */
export function detectPitch(samples: Float32Array, sampleRate: number): number | null {
  const size = samples.length;
  let rms = 0;
  for (let i = 0; i < size; i++) rms += samples[i] * samples[i];
  if (Math.sqrt(rms / size) < 0.01) return null; // silence

  const minLag = Math.floor(sampleRate / 1000);
  const maxLag = Math.min(Math.floor(sampleRate / 60), size - 1);
  let bestLag = -1;
  let best = 0;
  const correlations = new Float32Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1 && lag < size; lag++) {
    let sum = 0;
    let energy = 0;
    for (let i = 0; i + lag < size; i++) {
      sum += samples[i] * samples[i + lag];
      energy += samples[i] * samples[i] + samples[i + lag] * samples[i + lag];
    }
    correlations[lag] = energy ? (2 * sum) / energy : 0;
  }
  // Premier pic au-dessus de 0,9 × le maximum : évite de prendre le double de la période (octave en dessous).
  let max = 0;
  for (let lag = minLag; lag <= maxLag; lag++) max = Math.max(max, correlations[lag]);
  if (max < 0.5) return null; // pas de hauteur nette (bruit)
  for (let lag = minLag + 1; lag <= maxLag; lag++) {
    const c = correlations[lag];
    if (c >= 0.9 * max && c >= correlations[lag - 1] && c >= correlations[lag + 1]) {
      bestLag = lag;
      best = c;
      break;
    }
  }
  if (bestLag < 0 || best <= 0) return null;

  // Interpolation parabolique autour du pic : précision meilleure qu'un échantillon.
  const a = correlations[bestLag - 1];
  const b = correlations[bestLag];
  const c = correlations[bestLag + 1];
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  return sampleRate / (bestLag + (Number.isFinite(shift) ? shift : 0));
}

export interface Note {
  name: string;
  octave: number;
  /** Écart avec la note juste, en centièmes de demi-ton (-50 à +50). */
  cents: number;
  /** Fréquence de la note juste. */
  target: number;
}

/** Note la plus proche d'une fréquence (gamme tempérée, La = 440 Hz). */
export function noteFromFrequency(frequency: number): Note {
  const semitones = 12 * Math.log2(frequency / A4);
  const nearest = Math.round(semitones);
  const midi = 69 + nearest;
  return {
    name: NOTE_NAMES[((midi % 12) + 12) % 12],
    octave: Math.floor(midi / 12) - 1,
    cents: Math.round((semitones - nearest) * 100),
    target: A4 * Math.pow(2, nearest / 12),
  };
}

/** Corde de guitare la plus proche (en demi-tons). */
export function nearestString(frequency: number) {
  return GUITAR_STRINGS.reduce((best, s) =>
    Math.abs(Math.log2(frequency / s.frequency)) < Math.abs(Math.log2(frequency / best.frequency)) ? s : best,
  );
}

/** Juste à ±5 centièmes : l'oreille ne fait pas la différence. */
export function inTune(cents: number): boolean {
  return Math.abs(cents) <= 5;
}
