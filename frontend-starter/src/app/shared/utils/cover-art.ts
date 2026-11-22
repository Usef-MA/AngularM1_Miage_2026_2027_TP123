/*
 * Pochettes « zellige » : chaque piste reçoit un carreau de céramique
 * marocaine unique, calculé à partir de son identifiant. Même piste → même
 * carreau, sur toutes les pages et pour tous les utilisateurs, sans stocker
 * d'image. Les choix (palette, motif, nombre de carreaux, inclinaison) sont
 * des fonctions pures ; le dessin se fait dans un <canvas>.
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

/** Générateur pseudo-aléatoire « mulberry32 » : même graine → même suite de nombres entre 0 et 1. */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Couleurs marocaines : vert de Fès, bleu Majorelle, terre de Marrakech, safran, chaux, nuit. */
export const MOROCCO = {
  fes: '#2f6b4f',
  fesDark: '#24533d',
  majorelle: '#2650a0',
  terracotta: '#b5412c',
  safran: '#e0a21b',
  craie: '#f1ebe3',
  nuit: '#14213d',
  menthe: '#2c8c99',
} as const;

/** bg = fond, a / b / c = couleurs du motif, de la plus grande à la plus petite pièce. */
export interface ZelligePalette {
  bg: string;
  a: string;
  b: string;
  c: string;
}

const M = MOROCCO;
export const ZELLIGE_PALETTES: readonly ZelligePalette[] = [
  { bg: M.craie, a: M.fes, b: M.majorelle, c: M.safran },
  { bg: M.majorelle, a: M.craie, b: M.safran, c: M.fes },
  { bg: M.fesDark, a: M.craie, b: M.terracotta, c: M.nuit },
  { bg: M.terracotta, a: M.craie, b: M.nuit, c: M.safran },
  { bg: M.nuit, a: M.menthe, b: M.craie, c: M.safran },
  { bg: M.safran, a: M.nuit, b: M.craie, c: M.terracotta },
  { bg: M.craie, a: M.terracotta, b: M.nuit, c: M.fes },
  { bg: M.nuit, a: M.majorelle, b: M.craie, c: M.terracotta },
];

/**
 * Les trois motifs :
 * - `star-cross` : étoiles qui se touchent, les vides forment des croix ;
 * - `rosette` : grande rosace et petites étoiles aux coins ;
 * - `khatam` : étoiles à 8 branches emboîtées (deux carrés tournés de 45°).
 */
export type ZelligePattern = 'star-cross' | 'rosette' | 'khatam';
const PATTERNS: readonly ZelligePattern[] = ['star-cross', 'rosette', 'khatam'];

export interface ZelligeSpec {
  palette: ZelligePalette;
  pattern: ZelligePattern;
  /** Nombre de carreaux par côté. */
  cells: number;
  /** Inclinaison du motif en radians (0 ou 22,5°). */
  tilt: number;
}

/** Tire au sort (de façon reproductible) l'aspect du carreau d'une piste. */
export function zelligeFor(seed: string): ZelligeSpec {
  const random = seededRandom(hashString(seed));
  const palette = ZELLIGE_PALETTES[Math.floor(random() * ZELLIGE_PALETTES.length)];
  const cells = [2, 3, 3, 4][Math.floor(random() * 4)];
  const pattern = PATTERNS[Math.floor(random() * PATTERNS.length)];
  const tilt = random() < 0.35 ? Math.PI / 8 : 0;
  return { palette, pattern, cells, tilt };
}

/** Rapport rayon intérieur / extérieur des étoiles à 8 branches. */
const STAR_8_2 = Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8); // deux carrés superposés
const STAR_8_3 = Math.cos((3 * Math.PI) / 8) / Math.cos(Math.PI / 8); // étoile plus pointue

/** Les sommets d'une étoile à 8 branches (16 points, alternativement loin et près du centre). */
export function starPoints(x: number, y: number, outer: number, inner: number, rotation = 0): [number, number][] {
  return Array.from({ length: 16 }, (_, k) => {
    const angle = rotation + (k * Math.PI) / 8;
    const radius = k % 2 === 0 ? outer : inner;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });
}

function octagonPoints(x: number, y: number, radius: number): [number, number][] {
  return Array.from({ length: 8 }, (_, k) => {
    const angle = Math.PI / 8 + (k * Math.PI) / 4;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });
}

function shape(ctx: CanvasRenderingContext2D, points: [number, number][], fill: string, stroke = true): void {
  ctx.beginPath();
  points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) ctx.stroke();
}

/**
 * Dessine le carreau sur un canvas carré de `size` pixels.
 * `scrim` assombrit le bas pour qu'un titre blanc reste lisible par-dessus.
 * `pulse` (0 à 1) fait grossir les pièces centrales et `spin` (radians) les
 * fait tourner : c'est la « pochette vivante » pendant la lecture.
 */
export function drawZellige(
  ctx: CanvasRenderingContext2D,
  size: number,
  spec: ZelligeSpec,
  scrim = true,
  pulse = 0,
  spin = 0,
): void {
  const { palette: p, pattern, cells, tilt } = spec;
  const cell = size / cells;
  const k = 1 + 0.16 * Math.min(1, Math.max(0, pulse));

  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  // Rotation autour du centre ; on déborde de 2 carreaux pour couvrir les coins.
  ctx.translate(size / 2, size / 2);
  ctx.rotate(tilt);
  ctx.translate(-size / 2, -size / 2);
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, size * 0.008); // les joints entre les pièces
  ctx.strokeStyle = p.bg;

  for (let i = -2; i <= cells + 1; i++) {
    for (let j = -2; j <= cells + 1; j++) {
      const x = (i + 0.5) * cell;
      const y = (j + 0.5) * cell;
      if (pattern === 'star-cross') {
        shape(ctx, starPoints(x, y, cell * 0.5, cell * 0.5 * STAR_8_2), p.a);
        shape(ctx, octagonPoints(x, y, cell * 0.24 * k), p.b);
        shape(ctx, starPoints(x, y, cell * 0.17 * k, cell * 0.17 * k * STAR_8_3, Math.PI / 8 + spin), p.c, false);
      } else if (pattern === 'rosette') {
        shape(ctx, starPoints(x, y, cell * 0.46, cell * 0.46 * STAR_8_3, Math.PI / 8), p.a);
        shape(ctx, starPoints(x, y, cell * 0.28 * k, cell * 0.28 * k * STAR_8_2, spin), p.b);
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.07 * k, 0, Math.PI * 2);
        ctx.fillStyle = p.c;
        ctx.fill();
        shape(ctx, starPoints(i * cell, j * cell, cell * 0.16, cell * 0.16 * STAR_8_2, -spin), p.c);
      } else {
        shape(ctx, starPoints(x, y, cell * 0.48, cell * 0.48 * STAR_8_2, Math.PI / 8), p.a);
        shape(ctx, starPoints(x, y, cell * 0.36, cell * 0.36 * STAR_8_3, Math.PI / 8), p.bg);
        shape(ctx, starPoints(x, y, cell * 0.22 * k, cell * 0.22 * k * STAR_8_2, spin), p.b, false);
        shape(ctx, octagonPoints(i * cell, j * cell, cell * 0.12 * k), p.c);
      }
    }
  }
  ctx.restore();

  // Reflet d'émail en haut à gauche, comme une céramique vernie.
  const glaze = ctx.createRadialGradient(size * 0.25, size * 0.2, 0, size * 0.25, size * 0.2, size * 0.8);
  glaze.addColorStop(0, 'rgba(255,255,255,0.22)');
  glaze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glaze;
  ctx.fillRect(0, 0, size, size);

  if (scrim) {
    const shade = ctx.createLinearGradient(0, size * 0.45, 0, size);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
  }
}
