import { starPoints } from './cover-art';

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

/** Dessine la pièce sombre, le halo chaud de la lanterne et les étoiles de lumière. */
export function drawLantern(ctx: CanvasRenderingContext2D, width: number, height: number, level: number, rotation: number): void {
  const intensity = lanternIntensity(level);
  const cx = width / 2;
  const cy = height / 2;

  ctx.fillStyle = '#120d0a';
  ctx.fillRect(0, 0, width, height);

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.7);
  halo.addColorStop(0, `rgba(255, 190, 110, ${0.35 * intensity})`);
  halo.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  // « lighter » additionne les lumières : là où deux étoiles se croisent, c'est plus clair.
  ctx.globalCompositeOperation = 'lighter';
  for (const hole of lanternHoles(width, height, rotation)) {
    ctx.shadowColor = 'rgba(255, 200, 120, 0.9)';
    ctx.shadowBlur = hole.size * 1.5;
    ctx.fillStyle = `rgba(255, 205, 140, ${hole.alpha * intensity})`;
    ctx.beginPath();
    starPoints(hole.x, hole.y, hole.size, hole.size * 0.765, hole.angle).forEach(([px, py], i) =>
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py),
    );
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
