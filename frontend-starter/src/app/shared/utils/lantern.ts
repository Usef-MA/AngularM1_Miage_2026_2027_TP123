import { starPoints, ZelligePalette } from './cover-art';

/*
 * Lumière de lanterne marocaine : une lanterne ajourée posée au centre de
 * l'écran projette sur les murs des étoiles de lumière, disposées en anneaux.
 * Plus on s'éloigne, plus les étoiles sont grandes et pâles (comme une vraie
 * projection). L'intensité suit la musique ; les anneaux tournent doucement,
 * un sur deux dans l'autre sens.
 */

export const LANTERN_RINGS = 7;

export interface LanternHole {
  x: number;
  y: number;
  /** Rayon de l'étoile de lumière. */
  size: number;
  /** Opacité de base (avant l'effet de la musique), de 0 à 1. */
  alpha: number;
  /** Angle de l'étoile, pour qu'elle « regarde » vers le centre. */
  angle: number;
}

/**
 * Position des trous de lumière pour un écran `width` × `height`.
 * L'anneau n compte 6 + 4n étoiles ; les anneaux sont étirés en largeur
 * (×1,4) pour remplir un écran paysage.
 */
export function lanternHoles(width: number, height: number, rotation = 0): LanternHole[] {
  const holes: LanternHole[] = [];
  const unit = Math.min(width, height);
  const cx = width / 2;
  const cy = height / 2;
  for (let ring = 1; ring <= LANTERN_RINGS; ring++) {
    const radius = ring * unit * 0.13;
    const count = 6 + ring * 4;
    const direction = ring % 2 ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rotation * direction + ring * 0.3;
      holes.push({
        x: cx + radius * Math.cos(angle) * 1.4,
        y: cy + radius * Math.sin(angle),
        size: unit * (0.012 + ring * 0.006),
        alpha: 0.75 - ring * 0.07,
        angle,
      });
    }
  }
  return holes;
}

/** Intensité de la lumière selon le volume (0 à 1) : jamais éteinte, jamais aveuglante. */
export function lanternIntensity(level: number): number {
  return 0.5 + 0.5 * Math.min(1, Math.max(0, level));
}

// ---------------------------------------------------------------- Couleurs

/** « #c4572e » → [196, 87, 46] */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mélange deux couleurs : t = 0 → a, t = 1 → b. */
export function mix(a: string, b: string, t: number): [number, number, number] {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return [Math.round(r1 + (r2 - r1) * t), Math.round(g1 + (g2 - g1) * t), Math.round(b1 + (b2 - b1) * t)];
}

const rgb = ([r, g, b]: [number, number, number], alpha = 1) => `rgba(${r}, ${g}, ${b}, ${alpha})`;

/** Les couleurs de la pièce éclairée par la lanterne. */
export interface LanternTheme {
  /** Fond de la pièce (très sombre). */
  room: string;
  /** Couleur des étoiles de lumière et du halo central. */
  light: [number, number, number];
  /** Deux lueurs dans les coins, aux couleurs de la pochette. */
  accents: [[number, number, number], [number, number, number]];
}

/** La lanterne d'origine : lumière ambrée dans une pièce brune. */
export const WARM_LANTERN: LanternTheme = {
  room: '#120d0a',
  light: [255, 205, 140],
  accents: [
    [255, 190, 110],
    [255, 190, 110],
  ],
};

/**
 * Thème de la lanterne tiré de la pochette zellige du morceau :
 * - la pièce = la couleur de fond du carreau, assombrie à 88 % (vers le noir) ;
 * - la lumière = la couleur principale du carreau mélangée à moitié avec une
 *   lumière chaude (une lanterne reste une flamme, jamais une lumière froide) ;
 * - les deux lueurs des coins = les deux autres couleurs du carreau.
 */
export function lanternThemeFor(palette: ZelligePalette): LanternTheme {
  const [r, g, b] = mix(palette.bg, '#000000', 0.88);
  return {
    room: `rgb(${r}, ${g}, ${b})`,
    light: mix(palette.a, '#ffd9a0', 0.5),
    accents: [hexToRgb(palette.b), hexToRgb(palette.c)],
  };
}

/** Taille maximale (en pixels) du canvas de la lanterne : c'est de la lumière floue, une haute résolution ne se voit pas. */
export const LANTERN_MAX_SIZE = 1600;

/**
 * Taille de dessin du canvas pour un écran de `width` × `height` pixels CSS.
 * On dessine en 1 pixel par point (pas en Retina ×2) et au plus 1 600 pixels :
 * 4 à 8 fois moins de pixels à calculer, sans différence visible.
 */
export function lanternResolution(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, LANTERN_MAX_SIZE / Math.max(width, height, 1));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Taille de l'image modèle d'une étoile de lumière (avec son halo). */
const SPRITE_SIZE = 96;

/**
 * Une étoile de lumière, dessinée UNE fois avec son flou (shadowBlur) dans un
 * petit canvas. Le flou est l'opération la plus coûteuse d'un canvas : le
 * recalculer pour 154 étoiles à chaque image saccadait l'écran. On recopie
 * ensuite cette image avec drawImage, qui est presque gratuit.
 */
export function makeStarSprite(doc: Document = document, light: [number, number, number] = WARM_LANTERN.light): HTMLCanvasElement | null {
  const sprite = doc.createElement('canvas');
  sprite.width = sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext('2d');
  if (!ctx) return null;
  const c = SPRITE_SIZE / 2;
  const r = SPRITE_SIZE * 0.22; // l'étoile au centre, la marge autour reçoit le halo
  ctx.shadowColor = rgb(light, 0.9);
  ctx.shadowBlur = r * 1.5;
  ctx.fillStyle = rgb(light);
  ctx.beginPath();
  starPoints(c, c, r, r * 0.765).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fill();
  return sprite;
}

/**
 * Dessine la pièce sombre, le halo chaud de la lanterne et les étoiles de lumière.
 * Avec `sprite` (cas normal), chaque étoile est une copie de l'image modèle ;
 * sans, elles sont dessinées une à une (plus lent, gardé en secours).
 */
export function drawLantern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: number,
  rotation: number,
  sprite: CanvasImageSource | null = null,
  theme: LanternTheme = WARM_LANTERN,
): void {
  const intensity = lanternIntensity(level);
  const cx = width / 2;
  const cy = height / 2;
  const far = Math.max(width, height);

  ctx.fillStyle = theme.room;
  ctx.fillRect(0, 0, width, height);

  // Deux lueurs aux couleurs de la pochette, en haut à gauche et en bas à droite.
  const corners: [number, number][] = [
    [width * 0.12, height * 0.15],
    [width * 0.88, height * 0.85],
  ];
  corners.forEach(([x, y], i) => {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, far * 0.6);
    glow.addColorStop(0, rgb(theme.accents[i], 0.28 + 0.12 * intensity));
    glow.addColorStop(1, rgb(theme.accents[i], 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  });

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, far * 0.7);
  halo.addColorStop(0, rgb(theme.light, 0.35 * intensity));
  halo.addColorStop(1, rgb(theme.light, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  // « lighter » additionne les lumières : là où deux étoiles se croisent, c'est plus clair.
  ctx.globalCompositeOperation = 'lighter';
  for (const hole of lanternHoles(width, height, rotation)) {
    if (sprite) {
      // L'étoile occupe 44 % de l'image modèle : on agrandit l'image en conséquence.
      const drawn = hole.size / 0.22;
      ctx.globalAlpha = hole.alpha * intensity;
      ctx.drawImage(sprite, hole.x - drawn / 2, hole.y - drawn / 2, drawn, drawn);
      continue;
    }
    ctx.shadowColor = rgb(theme.light, 0.9);
    ctx.shadowBlur = hole.size * 1.5;
    ctx.fillStyle = rgb(theme.light, hole.alpha * intensity);
    ctx.beginPath();
    starPoints(hole.x, hole.y, hole.size, hole.size * 0.765, hole.angle).forEach(([px, py], i) =>
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py),
    );
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
