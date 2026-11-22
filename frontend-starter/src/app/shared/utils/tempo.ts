/**
 * Détection du tempo (Dar Sout) : enveloppe d'énergie à 100 images par seconde,
 * « attaques » (hausses d'énergie), puis autocorrélation entre 66 et 165 BPM.
 * Un léger a priori préfère les tempos autour de 100 BPM pour éviter de
 * trouver le double ou la moitié du vrai tempo.
 */
export function detectBpm(data: Float32Array, sampleRate: number): number {
  const hop = Math.round(sampleRate / 100);
  const n = Math.floor(data.length / hop);
  const logE = new Float32Array(n);
  const onset = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let e = 0;
    for (let j = i * hop, k = j + hop; j < k; j++) e += data[j] * data[j];
    logE[i] = Math.log(1e-9 + e);
  }
  for (let i = 1; i < n; i++) onset[i] = Math.max(0, logE[i] - logE[i - 1]);
  const score: Record<number, number> = {};
  let bestLag = 0;
  let best = 0;
  for (let lag = Math.floor(6000 / 165); lag <= Math.ceil(6000 / 66); lag++) {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += onset[i] * onset[i + lag];
    s /= n - lag;
    const bpm = 6000 / lag;
    const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 100) / 0.9, 2)); // préfère ~100 BPM
    score[lag] = s * prior;
    if (score[lag] > best) {
      best = score[lag];
      bestLag = lag;
    }
  }
  // Interpolation parabolique autour du meilleur décalage : précision inférieure à une image.
  const a = score[bestLag - 1] ?? 0;
  const b = score[bestLag];
  const c = score[bestLag + 1] ?? 0;
  const den = a - 2 * b + c;
  const refined = den ? bestLag + (0.5 * (a - c)) / den : bestLag;
  return Math.round(6000 / refined);
}

/** Durée analysée : les 60 premières secondes suffisent. */
export const TEMPO_SECONDS = 60;

/** Mélange les canaux en mono et garde au plus `seconds` secondes. */
export function mixToMono(channels: readonly Float32Array[], sampleRate: number, seconds = TEMPO_SECONDS): Float32Array {
  const length = Math.min(channels[0]?.length ?? 0, Math.floor(sampleRate * seconds));
  const mono = new Float32Array(length);
  for (const channel of channels) for (let i = 0; i < length; i++) mono[i] += channel[i] / channels.length;
  return mono;
}

/** Tempo plausible pour l'API (40 à 220 BPM) ; sinon null (silence, bruit). */
export function validBpm(bpm: number): number | null {
  return Number.isFinite(bpm) && bpm >= 40 && bpm <= 220 ? Math.round(bpm) : null;
}
