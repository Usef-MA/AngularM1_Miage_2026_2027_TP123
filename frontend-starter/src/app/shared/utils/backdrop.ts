/**
 * Fond F3 « Selon le tempo » de l'écran En lecture (Dar Sout).
 *
 * - sous 90 BPM : des dunes qui avancent ; à partir de 90 BPM (ou tempo inconnu) :
 *   trois anneaux tracés au qalam (calame) autour de la pochette ;
 * - vitesse = tempo (la phase compte des battements), respiration = basses,
 *   couleurs = les 3 émaux de la pochette, éclaircis de 18 %.
 *
 * Tout l'état est pré-alloué (tableaux typés) : la boucle d'animation ne crée
 * pas de tableaux ni d'objets à chaque image.
 */

export type BackdropMode = 'dunes' | 'qalam';

/** Tempo à partir duquel on passe des dunes au qalam. */
export const QALAM_FROM_BPM = 90;
/** Rayons des 3 anneaux, en multiples de R = 0,27 × min(largeur, hauteur). */
export const QALAM_RINGS = [1, 1.14, 1.32] as const;
export const RING_RADIUS = 0.27;
/** Un tour d'anneau toutes les 16 battements. */
export const BEATS_PER_TURN = 16;
export const DUNES = 9;
/** Points de forme d'onde par anneau. */
export const WAVE_POINTS = 128;
/** Taille FFT de l'analyseur du fond (bins 1 à 7 = basses). */
export const BACKDROP_FFT = 512;
/** Fond de l'écran, toujours sombre (--np-bg). */
export const NP_BG: readonly [number, number, number] = [13, 10, 9];

export function backdropMode(bpm: number | null | undefined): BackdropMode {
  return bpm && bpm < QALAM_FROM_BPM ? 'dunes' : 'qalam';
}

/** Phase en battements : phase += dt × bpm / 60. Sans tempo, on prend 100 BPM. */
export function advancePhase(phase: number, dt: number, bpm: number | null | undefined): number {
  return phase + (dt * (bpm || 100)) / 60;
}

/** Niveau des basses (0 à 1) : moyenne des bins 1 à 7 du spectre (octets 0 à 255). */
export function lowBand(freq: Uint8Array): number {
  let sum = 0;
  for (let i = 1; i <= 7; i++) sum += freq[i] ?? 0;
  return sum / 7 / 255;
}

/** Respiration : monte sur les attaques des basses, retombe de 10 % par image. */
export function nextPulse(pulse: number, low: number, prevLow: number): number {
  return Math.max(pulse * 0.9, Math.max(0, low - prevLow) * 5 + low * 0.25);
}

/** Mémoire lissée des basses : prevLow = 0,6 × low + 0,4 × prevLow. */
export function nextPrevLow(low: number, prevLow: number): number {
  return 0.6 * low + 0.4 * prevLow;
}

/** Éclaircit une composante de `amount` : v + (255 − v) × amount. */
export function lighten(v: number, amount = 0.18): number {
  return v + (255 - v) * amount;
}

/** Rapproche une composante de sa cible : c += (cible − c) × min(1, dt × 2,2), soit ~1,5 s. */
export function approach(current: number, target: number, dt: number): number {
  return current + (target - current) * Math.min(1, dt * 2.2);
}

/** Rotation d'un anneau (radians) : un tour en 16 battements, sens alterné. */
export function ringRotation(phase: number, ring: number): number {
  const turn = ((phase / BEATS_PER_TURN) * Math.PI * 2) % (Math.PI * 2);
  return ring % 2 ? -turn : turn;
}

/** Rayon d'un point d'anneau : R·k + onde × R × 0,32 + respiration × R × 0,1. */
export function ringRadius(R: number, k: number, wave: number, pulse: number): number {
  return R * k + wave * R * 0.32 + pulse * R * 0.1;
}

/** Épaisseur « calame » : fine dans l'axe de la plume (45°), large en travers. */
export function qalamWidth(theta: number, pulse: number, dpr: number): number {
  return dpr * (0.7 + 8.5 * Math.abs(Math.sin(theta - Math.PI / 4))) * (0.55 + 0.9 * pulse);
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Couleur opaque = couleur posée avec `alpha` sur le fond sombre (pas d'effet « perles » aux jointures). */
export function premix(r: number, g: number, b: number, alpha: number): string {
  const mixc = (c: number, bg: number) => Math.round(bg + (c - bg) * alpha);
  return `rgb(${mixc(r, NP_BG[0])}, ${mixc(g, NP_BG[1])}, ${mixc(b, NP_BG[2])})`;
}

export interface BackdropState {
  bpm: number | null;
  phase: number;
  pulse: number;
  prevLow: number;
  /** 3 couleurs × RVB, affichées et visées. */
  colors: Float32Array;
  targets: Float32Array;
  /** Tampons de l'analyseur, remplis par le moteur audio. */
  freq: Uint8Array<ArrayBuffer>;
  wave: Uint8Array<ArrayBuffer>;
  /** Forme d'onde réduite à 128 points, entre −1 et 1, bouclée (début = fin). */
  ring: Float32Array;
  /** Centre de la pochette et taille du canvas, en pixels du canvas. */
  cx: number;
  cy: number;
}

export function createBackdropState(): BackdropState {
  return {
    bpm: null,
    phase: 0,
    pulse: 0,
    prevLow: 0,
    colors: new Float32Array(9),
    targets: new Float32Array(9),
    freq: new Uint8Array(BACKDROP_FFT / 2),
    wave: new Uint8Array(BACKDROP_FFT).fill(128),
    ring: new Float32Array(WAVE_POINTS),
    cx: 0,
    cy: 0,
  };
}

/** Nouvelles couleurs visées (pochette du morceau), éclaircies de 18 %. `snap` : sans transition. */
export function setTargets(state: BackdropState, hexes: readonly string[], snap = false): void {
  for (let c = 0; c < 3; c++) {
    const rgb = hexToRgb(hexes[c] ?? '#c98a2e');
    for (let k = 0; k < 3; k++) {
      state.targets[c * 3 + k] = lighten(rgb[k]);
      if (snap) state.colors[c * 3 + k] = state.targets[c * 3 + k];
    }
  }
}

/**
 * Avance l'état d'une image de `dt` secondes. `live` = des données audio
 * fraîches ont été lues dans `freq` et `wave` (sinon la respiration retombe).
 */
export function stepBackdrop(state: BackdropState, dt: number, live: boolean): void {
  state.phase = advancePhase(state.phase, dt, state.bpm);
  const low = live ? lowBand(state.freq) : 0;
  state.pulse = nextPulse(state.pulse, low, state.prevLow);
  state.prevLow = nextPrevLow(low, state.prevLow);
  for (let i = 0; i < 9; i++) state.colors[i] = approach(state.colors[i], state.targets[i], dt);
  // Forme d'onde : 1 point sur 4, puis on retire la pente pour que l'anneau se referme.
  const step = state.wave.length / WAVE_POINTS;
  for (let i = 0; i < WAVE_POINTS; i++) state.ring[i] = live ? (state.wave[Math.floor(i * step)] - 128) / 128 : 0;
  const gap = state.ring[WAVE_POINTS - 1] - state.ring[0];
  for (let i = 0; i < WAVE_POINTS; i++) state.ring[i] -= (gap * i) / (WAVE_POINTS - 1);
}

/** Dessine une image complète du fond. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number, state: BackdropState, dpr: number): void {
  const [r0, g0, b0] = NP_BG;
  ctx.fillStyle = `rgb(${r0}, ${g0}, ${b0})`;
  ctx.fillRect(0, 0, width, height);

  // Halo : couleur 1 (qui respire), puis couleur 2, puis transparent.
  const c = state.colors;
  const cx = state.cx || width / 2;
  const cy = state.cy || height * 0.42;
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.7);
  halo.addColorStop(0, `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${0.26 + 0.12 * Math.min(1, state.pulse)})`);
  halo.addColorStop(0.45, `rgba(${c[3] | 0}, ${c[4] | 0}, ${c[5] | 0}, 0.08)`);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  if (backdropMode(state.bpm) === 'dunes') drawDunes(ctx, width, height, state, dpr);
  else drawQalam(ctx, width, height, state, dpr);
}

/** Trois anneaux autour de la pochette, qui suivent la forme d'onde, tracés au calame. */
export function drawQalam(ctx: CanvasRenderingContext2D, width: number, height: number, state: BackdropState, dpr: number): void {
  const R = RING_RADIUS * Math.min(width, height);
  const cx = state.cx || width / 2;
  const cy = state.cy || height * 0.42;
  const pulse = Math.min(1, state.pulse);
  ctx.lineCap = 'round';
  for (let ring = 0; ring < QALAM_RINGS.length; ring++) {
    const k = QALAM_RINGS[ring];
    const rotation = ringRotation(state.phase, ring);
    const c = state.colors;
    // Anneau extérieur un peu plus discret.
    ctx.strokeStyle = premix(c[ring * 3], c[ring * 3 + 1], c[ring * 3 + 2], 0.92 - ring * 0.14);
    let px = 0;
    let py = 0;
    for (let i = 0; i <= WAVE_POINTS; i++) {
      const index = i % WAVE_POINTS;
      const theta = (index / WAVE_POINTS) * Math.PI * 2 + rotation;
      const radius = ringRadius(R, k, state.ring[index], pulse);
      const x = cx + Math.cos(theta) * radius;
      const y = cy + Math.sin(theta) * radius;
      if (i > 0) {
        ctx.lineWidth = qalamWidth(theta, pulse, dpr);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      px = x;
      py = y;
    }
  }
}

/** Neuf crêtes de dunes dans la moitié basse, qui avancent avec la phase. */
export function drawDunes(ctx: CanvasRenderingContext2D, width: number, height: number, state: BackdropState, dpr: number): void {
  const pulse = Math.min(1, state.pulse);
  const amplitude = height * (0.012 + 0.05 * pulse);
  const step = Math.max(4, 6 * dpr);
  const c = state.colors;
  for (let i = 0; i < DUNES; i++) {
    const depth = i / (DUNES - 1); // 0 = au fond, 1 = devant
    const base = height * (0.52 + 0.46 * Math.pow(depth, 1.15));
    const k = ((Math.PI * 2) / width) * (1.1 + 0.18 * i);
    const drift = (state.phase * Math.PI) / 8; // un cycle toutes les 16 battements
    const a = amplitude * (0.6 + 0.4 * depth);
    const r = c[(i % 3) * 3];
    const g = c[(i % 3) * 3 + 1];
    const b = c[(i % 3) * 3 + 2];

    // La crête, puis le bas du canvas (côtés et bas hors champ : le contour ne s'y voit pas).
    ctx.beginPath();
    for (let x = -step; x <= width + step; x += step) {
      const y = base + a * (Math.sin(k * x - drift * (1 + 0.08 * i) + i * 1.7) + 0.35 * Math.sin(2.3 * k * x + drift * 0.5 + i));
      if (x < 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(width + step, height + step);
    ctx.lineTo(-step, height + step);
    ctx.closePath();
    ctx.fillStyle = premix(r, g, b, 0.14 + 0.62 * depth);
    ctx.fill();

    // Contour de la crête, légèrement éclairci.
    ctx.lineWidth = 1.2 * dpr;
    ctx.strokeStyle = premix(lighten(r, 0.25), lighten(g, 0.25), lighten(b, 0.25), 0.3 + 0.6 * depth);
    ctx.stroke();
  }
}
