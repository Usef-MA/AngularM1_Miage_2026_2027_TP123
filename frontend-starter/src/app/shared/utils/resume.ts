/*
 * Carte « Reprendre » de l'Accueil (H1) : la dernière piste écoutée et
 * l'endroit où on s'est arrêté, gardés dans ce navigateur pour chaque compte.
 * Fonctions pures, testées sans navigateur.
 */
import { formatTime } from '../../components/audio-player/format-time';

/** Préfixe de la clé localStorage ; on y ajoute l'identifiant du compte. */
export const RESUME_KEY = 'darsout-resume';
/** On enregistre la position toutes les 5 secondes d'écoute (et à chaque pause). */
export const RESUME_STEP_S = 5;
/** À moins de 3 s de la fin, « Reprendre » repart du début. */
export const RESUME_END_MARGIN_S = 3;

export interface ResumeState {
  id: string;
  title: string;
  bpm: number | null;
  ownerId?: string;
  /** Position en secondes. */
  position: number;
  /** Durée de la piste en secondes (0 si inconnue). */
  duration: number;
  /** Date de l'enregistrement (ISO). */
  at: string;
}

export function resumeKey(userId: string): string {
  return `${RESUME_KEY}:${userId}`;
}

/** Relit l'état enregistré ; valeur absente, illisible ou incomplète = null. */
export function parseResume(raw: string | null): ResumeState | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return null;
    const s = v as Record<string, unknown>;
    if (typeof s['id'] !== 'string' || !s['id'] || typeof s['title'] !== 'string') return null;
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0);
    return {
      id: s['id'],
      title: s['title'],
      bpm: typeof s['bpm'] === 'number' ? s['bpm'] : null,
      ownerId: typeof s['ownerId'] === 'string' ? s['ownerId'] : undefined,
      position: num(s['position']),
      duration: num(s['duration']),
      at: typeof s['at'] === 'string' ? s['at'] : '',
    };
  } catch {
    return null;
  }
}

/** Faut-il réenregistrer ? Oui si on a avancé (ou reculé) d'au moins RESUME_STEP_S secondes. */
export function shouldSave(lastSaved: number, position: number): boolean {
  return Math.abs(position - lastSaved) >= RESUME_STEP_S;
}

/** Où reprendre : là où on s'est arrêté, ou au début si la piste était presque finie. */
export function resumePosition(state: ResumeState): number {
  return state.duration > 0 && state.position >= state.duration - RESUME_END_MARGIN_S ? 0 : state.position;
}

/** Ligne de la carte : « Arrêté à 1:42 · 96 BPM ». */
export function resumeLine(state: ResumeState): string {
  const where = resumePosition(state) > 0 ? `Arrêté à ${formatTime(state.position)}` : 'À reprendre du début';
  return state.bpm ? `${where} · ${state.bpm} BPM` : where;
}
