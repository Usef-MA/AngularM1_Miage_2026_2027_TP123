/*
 * Pochettes générées : chaque piste reçoit un dégradé unique calculé à partir
 * de son identifiant. Même piste → même pochette, sur toutes les pages et pour
 * tous les utilisateurs, sans stocker d'image.
 */

/** Hachage FNV-1a 32 bits : rapide, stable et bien réparti. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface Cover {
  /** Teinte principale (0–359), réutilisable pour un halo ou un fond flou. */
  hue: number;
  /** Valeur CSS prête à mettre dans `background`. */
  background: string;
}

/**
 * Deux teintes voisines (écart de 30 à 90°) et un angle tirés du hachage.
 * Saturation et luminosité fixes : les pochettes restent harmonieuses entre
 * elles et lisibles en thème clair comme en thème sombre.
 */
export function coverFor(seed: string): Cover {
  const hash = hashString(seed);
  const hue = hash % 360;
  const hue2 = (hue + 30 + ((hash >>> 9) % 61)) % 360;
  const angle = (hash >>> 17) % 360;
  return {
    hue,
    background:
      `radial-gradient(circle at 30% 25%, hsl(${hue2} 85% 72% / 0.9), transparent 60%), ` +
      `linear-gradient(${angle}deg, hsl(${hue} 70% 52%), hsl(${hue2} 75% 38%))`,
  };
}
