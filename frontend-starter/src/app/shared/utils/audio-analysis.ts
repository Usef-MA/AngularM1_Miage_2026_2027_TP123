/**
 * Calculs des visualisations (Mission 3). Ce sont des fonctions pures :
 * elles reçoivent des nombres et renvoient des nombres, sans toucher au
 * navigateur, ce qui les rend faciles à tester.
 */

/**
 * Forme d'onde : découpe le son en `count` tranches et calcule la
 * puissance moyenne de chacune (moyenne des échantillons au carré),
 * gauche et droite confondues. Le résultat est ramené entre 0 et 1
 * (1 = la tranche la plus forte).
 *
 * On utilise la puissance moyenne et pas le pic : la musique actuelle est
 * mixée très fort, ses pics touchent presque tous le maximum et la forme
 * d'onde ressemblerait à un rectangle plein. La puissance fait mieux
 * ressortir la différence entre passages calmes et passages forts.
 */
export function computeWaveform(channels: Float32Array[], count: number): number[] {
  const length = channels[0]?.length ?? 0;
  if (!length || count < 1) return [];

  const size = Math.max(1, Math.floor(length / count));
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    let sum = 0;
    let n = 0;
    const end = Math.min(length, (i + 1) * size);
    for (const samples of channels) {
      for (let j = i * size; j < end; j++) sum += samples[j] * samples[j];
      n += Math.max(0, end - i * size);
    }
    values.push(n ? sum / n : 0);
  }

  const max = Math.max(...values);
  return max ? values.map((value) => value / max) : values;
}

/** Plage affichée par les vu-mètres : de -60 dB (vide) à 0 dB (plein). */
const METER_FLOOR_DB = -60;

/**
 * Vu-mètre : niveau moyen (RMS) d'un bloc d'échantillons, converti en
 * décibels puis ramené entre 0 et 1. On passe par les décibels parce que
 * l'oreille perçoit le volume de façon logarithmique.
 */
export function levelFromSamples(samples: Float32Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const rms = Math.sqrt(sum / samples.length);
  if (rms === 0) return 0;
  const decibels = 20 * Math.log10(rms);
  return Math.min(1, Math.max(0, 1 - decibels / METER_FLOOR_DB));
}

/**
 * Spectre : regroupe les fréquences de l'analyseur en `count` barres.
 * Les barres sont réparties sur une échelle logarithmique (de 40 Hz à
 * 16 kHz), comme l'oreille : sinon les graves tiendraient dans 2 barres
 * et les aigus dans tout le reste.
 *
 * @param data valeurs 0-255 de getByteFrequencyData()
 * @param sampleRate fréquence d'échantillonnage (souvent 44 100 ou 48 000 Hz)
 */
export function spectrumBars(data: Uint8Array, sampleRate: number, count: number, min = 40, max = 16000): number[] {
  const binWidth = sampleRate / 2 / data.length;
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    const from = min * Math.pow(max / min, i / count);
    const to = min * Math.pow(max / min, (i + 1) / count);
    const first = Math.min(data.length - 1, Math.floor(from / binWidth));
    const last = Math.min(data.length - 1, Math.max(first, Math.ceil(to / binWidth) - 1));
    let peak = 0;
    for (let bin = first; bin <= last; bin++) peak = Math.max(peak, data[bin]);
    bars.push(peak / 255);
  }
  return bars;
}
