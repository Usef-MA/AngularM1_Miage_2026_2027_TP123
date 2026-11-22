/**
 * Étoile à 8 branches (khatam) : deux carrés superposés, tournés de 45°.
 * Rapport rayon intérieur / extérieur = cos 45° / cos 22,5°.
 */
export const KHATAM_INNER = Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8);

/** Les 16 sommets de l'étoile (pointes et creux alternés), la première pointe en haut. */
export function khatamPoints(cx: number, cy: number, r: number): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 8;
    const radius = i % 2 ? r * KHATAM_INNER : r;
    points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return points;
}

/** Chemin SVG de l'étoile. */
export function khatamPath(cx: number, cy: number, r: number): string {
  return 'M' + khatamPoints(cx, cy, r).map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z';
}

/** Angle d'un curseur étoile (M4) : rotate(valeur × 2,7°), la valeur ramenée de 0 à 100. */
export function starAngle(value: number, min: number, max: number): number {
  if (max === min) return 0;
  const percent = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return percent * 2.7;
}
