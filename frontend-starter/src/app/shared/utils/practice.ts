/*
 * Outils de pratique (Mission 6) : fonctions pures pour la boucle A-B, la
 * vitesse de lecture et l'entraîneur de vitesse. Le moteur audio les utilise ;
 * elles se testent sans navigateur.
 */

/** Vitesse minimale, maximale et pas de réglage (50 % à 125 %, par 5 %). */
export const MIN_RATE = 0.5;
export const MAX_RATE = 1.25;
export const RATE_STEP = 0.05;
/** Une boucle doit durer au moins 1 seconde, sinon elle « bégaie ». */
export const MIN_LOOP = 1;

export interface Loop {
  start: number;
  end: number;
}

/** Borne la vitesse et l'arrondit au pas de 5 % (0,8333 → 0,85). */
export function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  const stepped = Math.round(rate / RATE_STEP) * RATE_STEP;
  return Math.min(MAX_RATE, Math.max(MIN_RATE, Number(stepped.toFixed(2))));
}

/**
 * Crée une boucle à partir de deux repères posés dans n'importe quel ordre.
 * Retourne null si elle est trop courte.
 */
export function makeLoop(a: number, b: number, minLength = MIN_LOOP): Loop | null {
  const start = Math.max(0, Math.min(a, b));
  const end = Math.max(a, b);
  return end - start >= minLength ? { start, end } : null;
}

/**
 * Où doit aller la lecture ? `null` = rien à faire. Si on atteint B, ou si
 * on s'est retrouvé avant A, on revient à A.
 */
export function loopTarget(time: number, loop: Loop | null): number | null {
  if (!loop) return null;
  return time >= loop.end || time < loop.start ? loop.start : null;
}

/**
 * Entraîneur de vitesse : à chaque tour de boucle, +5 %, sans dépasser 100 %.
 * C'est la méthode classique pour apprendre un passage difficile : lent,
 * puis un peu plus vite à chaque répétition.
 */
export function nextTrainerRate(rate: number): number {
  return rate >= 1 ? rate : Math.min(1, clampRate(rate + RATE_STEP));
}

/** « 85 % » */
export function formatRate(rate: number): string {
  return `${Math.round(rate * 100)} %`;
}
