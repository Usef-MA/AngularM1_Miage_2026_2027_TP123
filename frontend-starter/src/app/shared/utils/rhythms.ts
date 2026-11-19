import { InstrumentId } from './moroccan-synth';

/*
 * Rythmes du séquenceur. Chaque ligne s'écrit comme une partition simplifiée :
 * « x » = un coup, « . » = un silence. Le Gnaoua est en 12 pas (une mesure
 * ternaire, comme le 12/8 des qraqeb) ; les autres en 16 pas (doubles croches).
 */

/** Les lignes du séquenceur, dans l'ordre d'affichage. */
export const LANES: InstrumentId[] = ['doum', 'tek', 'ka', 'bendir', 'qraqeb', 'tbel', 'guembri-re'];

export interface Rhythm {
  id: string;
  label: string;
  bpm: number;
  steps: number;
  pattern: Partial<Record<InstrumentId, string>>;
}

export const RHYTHMS: Rhythm[] = [
  {
    id: 'gnaoua',
    label: 'Gnaoua',
    bpm: 100,
    steps: 12,
    pattern: {
      qraqeb: 'x.xx.xx.xx.x',
      doum: 'x.....x.....',
      tbel: '...x.....x..',
      'guembri-re': 'x.....x..x..',
    },
  },
  {
    id: 'chaabi',
    label: 'Chaâbi',
    bpm: 112,
    steps: 16,
    pattern: {
      doum: 'x.......x.x.....',
      tek: '..x.x.x...x.x.x.',
      bendir: 'x...x...x...x...',
      tbel: '....x.......x...',
    },
  },
  {
    id: 'maqsum',
    label: 'Maqsum',
    bpm: 96,
    steps: 16,
    pattern: {
      doum: 'x.......x.......',
      tek: '..x...x.....x...',
      ka: '....x.....x...x.',
      qraqeb: 'x.x.x.x.x.x.x.x.',
    },
  },
  {
    id: 'malfuf',
    label: 'Malfuf',
    bpm: 120,
    steps: 16,
    pattern: {
      doum: 'x...............',
      tek: '......x.....x...',
      ka: '..x.x.....x.x...',
      bendir: 'x.......x.......',
    },
  },
];

/** Grille vide : une ligne de `steps` cases par instrument. */
export function emptyGrid(steps: number): Record<string, boolean[]> {
  return Object.fromEntries(LANES.map((lane) => [lane, new Array<boolean>(steps).fill(false)]));
}

/** Transforme une partition « x..x » en grille de cases cochées. */
export function gridFromRhythm(rhythm: Rhythm): Record<string, boolean[]> {
  const grid = emptyGrid(rhythm.steps);
  for (const lane of LANES) {
    const line = rhythm.pattern[lane];
    if (line) grid[lane] = Array.from({ length: rhythm.steps }, (_, i) => line[i] === 'x');
  }
  return grid;
}

/** Durée d'un pas : une double croche (16 pas) ou une croche de 12/8 (12 pas) pour une mesure de 4 temps. */
export function stepDuration(bpm: number, steps: number): number {
  return (60 / bpm) * (4 / steps);
}

/**
 * Même technique que le métronome : on programme à l'avance les pas qui
 * tombent dans les 100 prochaines ms, sur l'horloge précise de la WebAudio API.
 */
export function scheduleSteps(now: number, next: number, step: number, bpm: number, steps: number, lookahead = 0.1) {
  const due: { time: number; step: number }[] = [];
  const length = stepDuration(bpm, steps);
  while (next < now + lookahead) {
    due.push({ time: next, step });
    next += length;
    step = (step + 1) % steps;
  }
  return { due, next, step };
}

/** Touches du clavier pour les 16 pads, par position physique (marche en AZERTY et en QWERTY). */
export const PAD_KEYS: { code: string; label: string }[] = [
  { code: 'Digit1', label: '1' }, { code: 'Digit2', label: '2' }, { code: 'Digit3', label: '3' }, { code: 'Digit4', label: '4' },
  { code: 'KeyQ', label: 'A' }, { code: 'KeyW', label: 'Z' }, { code: 'KeyE', label: 'E' }, { code: 'KeyR', label: 'R' },
  { code: 'KeyA', label: 'Q' }, { code: 'KeyS', label: 'S' }, { code: 'KeyD', label: 'D' }, { code: 'KeyF', label: 'F' },
  { code: 'KeyZ', label: 'W' }, { code: 'KeyX', label: 'X' }, { code: 'KeyC', label: 'C' }, { code: 'KeyV', label: 'V' },
];
