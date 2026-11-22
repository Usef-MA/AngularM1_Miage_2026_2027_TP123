/**
 * Logo « Bab Agnaou » (Dar Sout) : deux arches emboîtées et trois barres
 * d'égaliseur percées dans l'arche pleine. Grille de 100 × 100.
 */

/** Position et hauteur de repos des trois barres (en unités de la grille). */
export const LOGO_BARS = [
  { x: 42, base: 12 },
  { x: 47.75, base: 22 },
  { x: 53.5, base: 16 },
] as const;

/** Les barres restent posées sur cette ligne : y + hauteur = 80. */
export const LOGO_BAR_FLOOR = 80;

/** Hauteur d'une barre selon le niveau de sa bande (0 à 1) : base × (0,45 + 0,9 × niveau). */
export function barHeight(base: number, level: number): number {
  const clamped = Math.min(1, Math.max(0, level));
  return base * (0.45 + 0.9 * clamped);
}

/** Respiration lente quand rien ne joue : un niveau entre 0,25 et 0,75, décalé d'une barre à l'autre. */
export function breathingLevel(seconds: number, index: number): number {
  return 0.5 + 0.25 * Math.sin(seconds * 1.6 - index * 0.9);
}
