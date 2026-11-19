/*
 * Métronome (Mission 10) : fonctions pures.
 *
 * Un setInterval n'est pas assez précis pour un métronome (il peut avoir des
 * dizaines de millisecondes de retard). On utilise la technique du
 * « lookahead » : toutes les 25 ms, on regarde les clics qui tombent dans les
 * 100 prochaines ms et on les PROGRAMME à l'avance sur l'horloge de la
 * WebAudio API, qui est précise à l'échantillon près.
 */

export const MIN_BPM = 40;
export const MAX_BPM = 240;

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return 90;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

/** Durée d'un temps en secondes : 60 / BPM. */
export function beatDuration(bpm: number): number {
  return 60 / clampBpm(bpm);
}

export interface Beat {
  /** Heure du clic sur l'horloge WebAudio (secondes). */
  time: number;
  /** Numéro du temps dans la mesure (0 = premier temps, accentué). */
  index: number;
}

/**
 * Les clics à programmer entre maintenant et maintenant + lookahead.
 * `next` = heure du prochain clic, `index` = son numéro dans la mesure.
 * Retourne les clics et l'état pour le prochain appel.
 */
export function scheduleBeats(
  now: number,
  next: number,
  index: number,
  bpm: number,
  beatsPerBar: number,
  lookahead = 0.1,
): { beats: Beat[]; next: number; index: number } {
  const beats: Beat[] = [];
  const step = beatDuration(bpm);
  while (next < now + lookahead) {
    beats.push({ time: next, index });
    next += step;
    index = (index + 1) % beatsPerBar;
  }
  return { beats, next, index };
}

/**
 * Tap tempo : on tape au rythme de la musique, le tempo est la moyenne des
 * derniers intervalles (en ms). Une pause de plus de 2 s recommence le calcul.
 * Retourne null s'il n'y a pas encore assez de tapes.
 */
export function tapTempo(taps: number[]): number | null {
  const recent: number[] = [];
  for (let i = taps.length - 1; i > 0 && recent.length < 6; i--) {
    const gap = taps[i] - taps[i - 1];
    if (gap > 2000) break;
    recent.push(gap);
  }
  if (!recent.length) return null;
  const average = recent.reduce((a, b) => a + b, 0) / recent.length;
  return clampBpm(60000 / average);
}
