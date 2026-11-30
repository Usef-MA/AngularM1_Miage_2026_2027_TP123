import { InstrumentId } from './moroccan-synth';
import { Rhythm, stepDuration } from './rhythms';

/*
 * Studio v2 (rendu) : poser sa voix sur une instru, comme dans un petit logiciel
 * de studio. Fonctions pures : effets, sélection, plan des effets dans le temps,
 * format d'export et encodage WAV. Le branchement WebAudio est dans StudioService.
 */

/** Réglages des effets appliqués à la voix. */
export interface VoiceFx {
  /** Réverbération « Riad » (cour intérieure), de 0 à 1. */
  reverb: number;
  /** Écho (delay avec retours), de 0 à 1. */
  echo: number;
  /** Voix « radio / téléphone » : on ne garde que les médiums. */
  radio: boolean;
  /** Ampli guitare (saturation), de 0 à 1 ; 0 = coupé (par défaut). */
  drive: number;
}

export type FxPresetId = 'sec' | 'riad' | 'echo' | 'radio' | 'ampli';

/** Préréglages proposés en un clic ; « Sec » = voix brute. */
export const FX_PRESETS: Record<FxPresetId, { label: string; fx: VoiceFx }> = {
  sec: { label: 'Sec', fx: { reverb: 0, echo: 0, radio: false, drive: 0 } },
  riad: { label: 'Riad', fx: { reverb: 0.45, echo: 0, radio: false, drive: 0 } },
  echo: { label: 'Écho', fx: { reverb: 0.15, echo: 0.4, radio: false, drive: 0 } },
  radio: { label: 'Radio', fx: { reverb: 0, echo: 0.1, radio: true, drive: 0 } },
  ampli: { label: 'Ampli guitare', fx: { reverb: 0.1, echo: 0, radio: false, drive: 0.45 } },
};

/** Le préréglage qui correspond exactement aux réglages, sinon null (« Perso »). */
export function matchPreset(fx: VoiceFx): FxPresetId | null {
  const same = (a: VoiceFx, b: VoiceFx) => a.reverb === b.reverb && a.echo === b.echo && a.radio === b.radio && a.drive === b.drive;
  return (Object.keys(FX_PRESETS) as FxPresetId[]).find((id) => same(FX_PRESETS[id].fx, fx)) ?? null;
}

/** Vrai si au moins un effet est actif. */
export function hasFx(fx: VoiceFx): boolean {
  return fx.reverb > 0 || fx.echo > 0 || fx.radio || fx.drive > 0;
}

/** Passage sélectionné sur la piste voix, en secondes dans le mix. */
export interface Selection {
  start: number;
  end: number;
}

/** Sélection trop courte en dessous de cette durée : c'est un simple clic. */
export const MIN_SELECTION = 0.25;

/**
 * Convertit un glisser de souris (en pixels sur une piste de `width` pixels qui
 * représente `duration` secondes) en sélection. Peu importe le sens du glisser ;
 * la sélection reste dans la piste ; un clic (trop court) donne null.
 */
export function selectionFromDrag(x0: number, x1: number, width: number, duration: number): Selection | null {
  if (width <= 0 || duration <= 0) return null;
  const toTime = (x: number) => Math.min(duration, Math.max(0, (x / width) * duration));
  const a = toTime(Math.min(x0, x1));
  const b = toTime(Math.max(x0, x1));
  if (b - a < MIN_SELECTION) return null;
  return { start: round(a), end: round(b) };
}

/** Un changement de dosage des effets à un instant du mix : 1 = avec effets, 0 = voix sèche. */
export interface FxStep {
  time: number;
  wet: number;
}

/**
 * Quand les effets s'appliquent. Sur « toute la voix » : tout le temps. Sur la
 * sélection : sec avant, effets pendant, sec après (les queues de réverb et
 * d'écho continuent naturellement après la fin du passage).
 */
export function fxSchedule(scope: 'all' | 'selection', selection: Selection | null): FxStep[] {
  if (scope === 'all' || !selection) return [{ time: 0, wet: 1 }];
  return [
    { time: 0, wet: 0 },
    { time: selection.start, wet: 1 },
    { time: selection.end, wet: 0 },
  ];
}

/** Dosage des effets à l'instant `time` (la dernière étape déjà passée). */
export function wetAt(steps: FxStep[], time: number): number {
  let wet = steps[0]?.wet ?? 1;
  for (const step of steps) if (step.time <= time) wet = step.wet;
  return wet;
}

/**
 * Où commencer chaque piste quand on lance la lecture à la position `from` du mix.
 * La voix commence à `offset` secondes dans le mix (négatif = plus tôt, pour
 * rattraper le retard du micro). Résultat : délai avant de lancer la voix, et
 * position de départ dans le fichier voix.
 */
export function voiceStart(from: number, offset: number): { delay: number; at: number } {
  return from < offset ? { delay: round(offset - from), at: 0 } : { delay: 0, at: round(from - offset) };
}

/** Durée du mix : jusqu'à la fin de la voix, plus une queue pour la réverb / l'écho, sans dépasser l'instru. */
export function mixLength(instru: number, voice: number, offset: number, tail = 2): number {
  if (voice <= 0) return round(instru);
  return round(Math.min(instru, Math.max(0, offset + voice) + tail));
}

/** Taille maximale d'un fichier accepté par l'API (25 Mo), avec une marge. */
export const UPLOAD_LIMIT = 24 * 1024 * 1024;

/**
 * Format du WAV exporté : la meilleure qualité qui tient sous la limite d'envoi
 * (stéréo 44,1 kHz d'abord, puis mono, puis 22 kHz). 16 bits par échantillon.
 */
export function exportFormat(seconds: number, limit = UPLOAD_LIMIT): { channels: number; sampleRate: number } {
  const options = [
    { channels: 2, sampleRate: 44100 },
    { channels: 1, sampleRate: 44100 },
    { channels: 2, sampleRate: 22050 },
    { channels: 1, sampleRate: 22050 },
  ];
  return options.find((o) => wavSize(seconds, o.channels, o.sampleRate) <= limit) ?? options[options.length - 1];
}

/** Taille en octets d'un WAV 16 bits (44 octets d'en-tête). */
export function wavSize(seconds: number, channels: number, sampleRate: number): number {
  return 44 + Math.ceil(seconds * sampleRate) * channels * 2;
}

/**
 * Encode des canaux (échantillons de -1 à 1) en fichier WAV PCM 16 bits,
 * le format le plus simple : un en-tête de 44 octets puis les échantillons
 * entrelacés (gauche, droite, gauche, droite…).
 */
export function encodeWav(channels: Float32Array[], sampleRate: number): ArrayBuffer {
  const count = channels.length;
  const length = channels[0]?.length ?? 0;
  const buffer = new ArrayBuffer(44 + length * count * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + length * count * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true); // taille du bloc « fmt »
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, count, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * count * 2, true); // octets par seconde
  view.setUint16(32, count * 2, true); // octets par échantillon (tous canaux)
  view.setUint16(34, 16, true); // bits par échantillon
  text(36, 'data');
  view.setUint32(40, length * count * 2, true);
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < count; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return buffer;
}

/** Temps de l'écho : une croche au tempo de l'instru (ou 0,3 s si le tempo est inconnu). */
export function echoTime(bpm: number | null | undefined): number {
  return bpm ? round(Math.min(1, 30 / bpm)) : 0.3;
}

/** Décompte avant l'enregistrement : 4 temps au tempo de l'instru (sinon 0,6 s par temps). */
export function countInBeat(bpm: number | null | undefined): number {
  return bpm ? round(60 / bpm) : 0.6;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

// ---------------------------------------------------------------- Décompte et percus

/** Le décompte se joue à la darbouka : « doum – tek – tek – doum », puis l'instru part. */
export const COUNT_IN: { id: InstrumentId; word: string }[] = [
  { id: 'doum', word: 'Doum' },
  { id: 'tek', word: 'Tek' },
  { id: 'tek', word: 'Tek' },
  { id: 'doum', word: 'Yallah' },
];

/** La 3ᵉ piste de la session : un rythme de la Table joué par-dessus l'instru. */
export interface PercSettings {
  /** Identifiant d'un rythme de la Table (RHYTHMS), ou null = pas de percus. */
  rhythm: string | null;
  volume: number;
  /** Décalage de la grille en secondes (pour tomber sur le premier temps de l'instru). */
  offset: number;
}

export const NO_PERCS: PercSettings = { rhythm: null, volume: 0.7, offset: 0 };

/**
 * Tous les coups de percus entre `from` et `to` secondes (temps du mix),
 * au tempo de l'instru. Un coup tombe à offset + n × durée d'un pas.
 */
export function percHits(rhythm: Rhythm, bpm: number, from: number, to: number, offset = 0): { time: number; id: InstrumentId }[] {
  const step = stepDuration(bpm, rhythm.steps);
  const lines = Object.entries(rhythm.pattern) as [InstrumentId, string][];
  const hits: { time: number; id: InstrumentId }[] = [];
  const first = Math.max(0, Math.ceil((from - offset) / step - 1e-9));
  for (let n = first; offset + n * step < to; n++) {
    const time = offset + n * step;
    if (time < 0) continue;
    const i = n % rhythm.steps;
    for (const [id, line] of lines) if (line[i] === 'x') hits.push({ time: round(time), id });
  }
  return hits;
}

/** Largeur d'une mesure de 4 temps sur la timeline, en % (pour la grille de la piste percus). */
export function barPercent(bpm: number | null, duration: number): number {
  return bpm && duration > 0 ? (100 * 4 * 60) / bpm / duration : 0;
}
