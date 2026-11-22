/**
 * Pochettes C2 « carreaux de zellige » (Dar Sout).
 *
 * Même titre = même pochette, partout, sans rien stocker :
 * titre → hachage FNV-1a 32 bits → graine d'un générateur mulberry32 →
 * tirages dans un ordre fixe (fond, 3 émaux, puis couleur et sens de chaque case).
 * Chaque case porte un quart de cercle (coin en haut à gauche) tourné de 0, 90,
 * 180 ou 270° autour du centre de la case. Variante C2b : joints entre les carreaux.
 */

export interface Glaze {
  name: string;
  hex: string;
}

export const CHAUX: Glaze = { name: 'Chaux', hex: '#F1EBE3' };
export const MANGANESE: Glaze = { name: 'Manganèse', hex: '#1E1A1C' };
export const GLAZES: readonly Glaze[] = [
  { name: 'Brique', hex: '#B5412C' },
  { name: 'Safran', hex: '#E0A21B' },
  { name: 'Cobalt de Fès', hex: '#2650A0' },
  { name: 'Turquoise', hex: '#2C8C99' },
  { name: 'Vert de Fès', hex: '#2F6B4F' },
  { name: 'Miel', hex: '#C98A3A' },
  { name: 'Aubergine', hex: '#5B2A4A' },
  { name: "Rose de M'Gouna", hex: '#C2546E' },
];

/** Couleur du joint (C2b) selon le fond du carreau. */
export const JOINTS: Record<string, string> = { [CHAUX.hex]: '#D8CEC0', [MANGANESE.hex]: '#3A3336' };
/** Largeur du joint et arrondi des carreaux, en centièmes du côté de la pochette. */
export const JOINT_WIDTH = 1.3;
export const TILE_RADIUS = 0.8;

/** Hachage FNV-1a 32 bits d'une chaîne. */
export function fnv1a(s: string): number {
  let h = 2166136261;
  for (const ch of s) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Générateur pseudo-aléatoire mulberry32 : même graine → même suite, valeurs dans [0, 1[. */
export function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TileCell {
  x: number;
  y: number;
  /** Indice dans `colors` (0, 1 ou 2). */
  color: number;
  /** Nombre de quarts de tour (0 à 3). */
  quarterTurns: number;
}

export interface TileCover {
  background: Glaze;
  colors: Glaze[];
  size: number;
  cells: TileCell[];
}

export function tileCover(title: string, size = 4): TileCover {
  const r = mulberry32(fnv1a(title));
  const background = r() < 0.62 ? CHAUX : MANGANESE;
  const pool = [...GLAZES];
  const colors: Glaze[] = [];
  for (let i = 0; i < 3; i++) colors.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const cells: TileCell[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) cells.push({ x, y, color: Math.floor(r() * 3), quarterTurns: Math.floor(r() * 4) });
  return { background, colors, size, cells };
}

/**
 * Dessine la pochette sur un canvas carré de `side` pixels.
 * `scrim` assombrit le bas pour un titre blanc écrit par-dessus ;
 * `pulse` (0 à 1) fait respirer les quarts de cercle (pochette vivante).
 */
export function drawTileCover(ctx: CanvasRenderingContext2D, side: number, cover: TileCover, scrim = true, pulse = 0): void {
  const joint = (side * JOINT_WIDTH) / 100;
  const radius = (side * TILE_RADIUS) / 100;
  const cell = side / cover.size;
  const tile = cell - joint;
  const reach = tile * (1 - 0.14 * Math.min(1, Math.max(0, pulse)));

  ctx.fillStyle = JOINTS[cover.background.hex];
  ctx.fillRect(0, 0, side, side);

  for (const { x, y, color, quarterTurns } of cover.cells) {
    const left = x * cell + joint / 2;
    const top = y * cell + joint / 2;
    ctx.save();
    roundedRect(ctx, left, top, tile, tile, radius);
    ctx.fillStyle = cover.background.hex;
    ctx.fill();
    ctx.clip();
    // Quart de cercle dont le coin est en haut à gauche, tourné autour du centre de la case.
    ctx.translate(left + tile / 2, top + tile / 2);
    ctx.rotate((quarterTurns * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(-tile / 2, -tile / 2);
    ctx.arc(-tile / 2, -tile / 2, reach, 0, Math.PI / 2);
    ctx.closePath();
    ctx.fillStyle = cover.colors[color].hex;
    ctx.fill();
    ctx.restore();
  }

  // Reflet d'émail en haut à gauche, comme une céramique vernie.
  const glaze = ctx.createRadialGradient(side * 0.25, side * 0.2, 0, side * 0.25, side * 0.2, side * 0.8);
  glaze.addColorStop(0, 'rgba(255,255,255,0.18)');
  glaze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glaze;
  ctx.fillRect(0, 0, side, side);

  if (scrim) {
    const shade = ctx.createLinearGradient(0, side * 0.45, 0, side);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, side, side);
  }
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
