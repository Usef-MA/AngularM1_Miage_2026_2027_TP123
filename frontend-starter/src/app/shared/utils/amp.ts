/*
 * Simulateur d'ampli guitare (Mission 7) : fonctions pures.
 * Le son de la guitare passe par :
 *   gain d'entrée (drive) → saturation (WaveShaper) → tonalité (filtre) →
 *   « baffle » (on coupe l'extrême grave et l'extrême aigu, comme un HP de guitare) → volume
 */

export type AmpModel = 'voice' | 'clean' | 'crunch' | 'disto';

export interface AmpSettings {
  /** Quantité de saturation, de 0 à 1. */
  drive: number;
  /** Brillance, de 0 (sourd) à 1 (brillant). */
  tone: number;
}

/**
 * « Voix » (par défaut) : micro propre, sans ampli, avec l'annulation d'écho du
 * navigateur — c'est ce qu'il faut pour poser sa voix sur une instru sans larsen.
 * Puis les trois sons classiques d'un ampli guitare, à choisir soi-même.
 */
export const AMP_MODELS: Record<AmpModel, { label: string; settings: AmpSettings }> = {
  voice: { label: 'Voix', settings: { drive: 0, tone: 1 } },
  clean: { label: 'Clean', settings: { drive: 0.05, tone: 0.6 } },
  crunch: { label: 'Crunch', settings: { drive: 0.45, tone: 0.55 } },
  disto: { label: 'Disto', settings: { drive: 0.85, tone: 0.45 } },
};

/**
 * Courbe de saturation pour un WaveShaperNode : chaque échantillon d'entrée
 * (de -1 à 1) est transformé par une fonction en « S ». Plus `drive` est
 * grand, plus le S est raide : les crêtes sont écrasées et le son sature.
 * Formule classique : y = (1 + k) · x / (1 + k · |x|).
 */
export function distortionCurve(drive: number, samples = 1024): Float32Array<ArrayBuffer> {
  const k = Math.max(0, Math.min(1, drive)) * 100;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

/** Fréquence de coupure du filtre de tonalité : de 1,2 kHz (sourd) à 7 kHz (brillant). */
export function toneFrequency(tone: number): number {
  const t = Math.max(0, Math.min(1, tone));
  // Échelle logarithmique, comme l'oreille.
  return Math.round(1200 * Math.pow(7000 / 1200, t));
}

/**
 * Plus on sature, plus le volume monte : on compense pour que les trois
 * sons aient à peu près le même niveau.
 */
export function makeupGain(drive: number): number {
  return 1 / (1 + 2.5 * Math.max(0, Math.min(1, drive)));
}

/**
 * Format d'enregistrement : le premier que le navigateur sait produire.
 * Ogg (Firefox) et MP4 (Safari) sont déjà acceptés par l'API ; WebM (Chrome)
 * a été ajouté en Mission 7.
 */
export const RECORDING_TYPES = ['audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];

export function pickRecordingType(isSupported: (type: string) => boolean): string | null {
  return RECORDING_TYPES.find((type) => isSupported(type)) ?? null;
}

/** « audio/webm;codecs=opus » → « audio/webm » (le type accepté par l'API). */
export function baseType(type: string): string {
  return type.split(';')[0].trim();
}

const EXTENSIONS: Record<string, string> = { 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/webm': 'webm' };

/** Nom de fichier et titre d'une prise : « Prise — Blues en La (19/11 14:05) ». */
export function takeTitle(trackTitle: string, date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return `Prise — ${trackTitle || 'sans titre'} (${stamp})`;
}

export function takeFileName(type: string): string {
  return `prise.${EXTENSIONS[baseType(type)] ?? 'webm'}`;
}

/** Vrai pour les sons d'ampli guitare (saturation, baffle), faux pour la voix. */
export function isGuitarModel(model: AmpModel): boolean {
  return model !== 'voice';
}

/**
 * Réglages du micro demandés au navigateur. Pour la voix, on garde l'annulation
 * d'écho et la réduction de bruit (c'est elle qui empêche l'instru sortie des
 * haut-parleurs de revenir dans le micro). Pour une guitare branchée sur une
 * carte son, on les coupe : elles abîment le son.
 */
export function micConstraints(model: AmpModel): MediaTrackConstraints {
  const voice = !isGuitarModel(model);
  return { echoCancellation: voice, noiseSuppression: voice, autoGainControl: voice };
}
