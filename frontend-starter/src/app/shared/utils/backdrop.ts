/**
 * Fond F3 « Selon le tempo » de l'écran En lecture (Dar Sout).
 *
 * Reprise fidèle des fonctions frame, backdrop, qalam et dunes du cahier de
 * design (`dar-sout-v2.html`) :
 * - sous 90 BPM : des dunes ; à partir de 90 BPM (ou tempo inconnu) : trois
 *   anneaux tracés au qalam (calame) autour de la pochette ;
 * - vitesse = tempo (la phase compte des battements), respiration = basses,
 *   couleurs = les 3 émaux de la pochette, éclaircis de 18 %, avec un fondu
 *   d'environ 1,5 s au changement de piste ;
 * - traits du qalam opaques (couleur pré-mélangée avec le fond) : pas d'effet
 *   « perles » aux jointures des segments.
 *
 * Différence volontaire avec le cahier : tout l'état est pré-alloué (tableaux
 * typés), la boucle d'animation ne crée ni tableau ni objet à chaque image.
 */

export type BackdropMode = 'dunes' | 'qalam';

/** Tempo à partir duquel on passe des dunes au qalam. */
export const QALAM_FROM_BPM = 90;
/** R = 0,27 × min(largeur, hauteur). */
export const RING_RADIUS = 0.27;
/** Centre des anneaux et du halo, en fraction de la hauteur. */
export const QALAM_CENTER_Y = 0.43;
export const HALO_CENTER_Y = 0.42;
/** Un tour d'anneau toutes les 16 battements. */
export const BEATS_PER_TURN = 16;
export const DUNES = 9;
/** Points de forme d'onde par anneau. */
export const WAVE_POINTS = 128;
/** Taille FFT de l'analyseur du fond (bins 1 à 7 = basses). */
export const BACKDROP_FFT = 512;
/** Pas de temps maximal d'une image (s) : après un onglet en arrière-plan, pas de saut. */
export const MAX_DT = 0.05;
/** Fond de l'écran, toujours sombre (--np-bg). */
export const NP_BG = '#0D0A09';
/** Composante utilisée pour pré-mélanger les traits avec le fond (comme le cahier). */
export const PREMIX_BG = 13;

/**
 * Les 3 anneaux, de l'extérieur vers l'intérieur (ordre de dessin) :
 * rayon (× R), couleur de la pochette, opacité, sens de rotation.
 */
export const QALAM_RINGS = [
  { k: 1.32, color: 1, alpha: 0.55, dir: -1 },
  { k: 1.14, color: 2, alpha: 0.7, dir: 1 },
  { k: 1, color: 0, alpha: 1, dir: -1 },
] as const;

export function backdropMode(bpm: number | null | undefined): BackdropMode {
  return (bpm || 100) < QALAM_FROM_BPM ? 'dunes' : 'qalam';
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

/** Sans son : respiration synthétique calée sur le battement (pic au début de chaque temps). */
export function idlePulse(phase: number): number {
  return 0.15 + 0.6 * Math.pow(1 - (phase % 1), 4);
}

/** Sans son : forme d'onde synthétique du cahier. */
export function idleWave(i: number, phase: number, pulse: number): number {
  return Math.sin((i / WAVE_POINTS) * Math.PI * 6 + phase * 1.5) * 0.35 * pulse + Math.sin(i * 0.41 + phase * 4) * 0.1;
}

/** Éclaircit une composante de `amount` : v + (255 − v) × amount. */
export function lighten(v: number, amount = 0.18): number {
  return v + (255 - v) * amount;
}

/** Rapproche une composante de sa cible : c += (cible − c) × min(1, dt × 2,2), soit ~1,5 s. */
export function approach(current: number, target: number, dt: number): number {
  return current + (target - current) * Math.min(1, dt * 2.2);
}

/** Rotation de l'anneau `ring` (0 = extérieur) : un tour en 16 battements, décalée d'1 radian par anneau. */
export function ringRotation(phase: number, ring: number): number {
  return (QALAM_RINGS[ring].dir * phase * Math.PI * 2) / BEATS_PER_TURN + ring;
}

/** Rayon d'un point d'anneau : R·k + onde × R × 0,32 + respiration × R × 0,1. */
export function ringRadius(R: number, k: number, wave: number, pulse: number): number {
  return R * k + wave * R * 0.32 + pulse * R * 0.1;
}

/**
 * Épaisseur « calame » : fine dans l'axe de la plume (45°), large en travers,
 * plus épaisse quand ça respire ; les deux anneaux extérieurs à 70 %.
 */
export function qalamWidth(theta: number, pulse: number, dpr: number, inner = true): number {
  return dpr * (0.7 + 8.5 * Math.abs(Math.sin(theta - Math.PI / 4))) * (0.55 + pulse * 0.9) * (inner ? 1 : 0.7);
}

/** Opacité d'un anneau, qui respire : alpha × (0,6 + 0,4 × pulse). */
export function ringAlpha(alpha: number, pulse: number): number {
  return alpha * (0.6 + 0.4 * pulse);
}

/** Composante opaque : couleur posée avec l'opacité `a` sur le fond (13). */
export function premixChannel(c: number, a: number): number {
  return c * a + PREMIX_BG * (1 - a);
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Même écriture que le cahier : composantes arrondies. */
export function rgba(r: number, g: number, b: number, a: number): string {
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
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
  /** Forme d'onde réduite à 128 points, entre −1 et 1. */
  ring: Float32Array;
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
  };
}

/** Nouvelles couleurs visées (pochette du morceau), éclaircies de 18 %. `snap` : sans fondu. */
export function setTargets(state: BackdropState, hexes: readonly string[], snap = false): void {
  for (let c = 0; c < 3; c++) {
    const rgb = hexToRgb(hexes[c] ?? '#C98A2E');
    for (let k = 0; k < 3; k++) {
      state.targets[c * 3 + k] = lighten(rgb[k]);
      if (snap) state.colors[c * 3 + k] = state.targets[c * 3 + k];
    }
  }
}

/**
 * Avance l'état d'une image de `dt` secondes (fonction frame du cahier).
 * `live` = des données audio fraîches ont été lues dans `freq` et `wave` ;
 * sinon respiration et onde synthétiques, calées sur le tempo.
 */
export function stepBackdrop(state: BackdropState, dt: number, live: boolean): void {
  dt = Math.min(MAX_DT, Math.max(0, dt));
  state.phase = advancePhase(state.phase, dt, state.bpm);
  if (live) {
    const low = lowBand(state.freq);
    state.pulse = nextPulse(state.pulse, low, state.prevLow);
    state.prevLow = nextPrevLow(low, state.prevLow);
    const step = state.wave.length / WAVE_POINTS;
    for (let i = 0; i < WAVE_POINTS; i++) state.ring[i] = (state.wave[i * step] - 128) / 128;
  } else {
    state.pulse = idlePulse(state.phase);
    for (let i = 0; i < WAVE_POINTS; i++) state.ring[i] = idleWave(i, state.phase, state.pulse);
  }
  for (let i = 0; i < 9; i++) state.colors[i] = approach(state.colors[i], state.targets[i], dt);
}

/** Dessine une image complète : dunes ou qalam selon le tempo. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number, state: BackdropState, dpr: number): void {
  if (backdropMode(state.bpm) === 'dunes') drawDunes(ctx, width, height, state, dpr);
  else drawQalam(ctx, width, height, state, dpr);
}

/** Fond commun : noir chaud, puis halo couleur 1 (qui respire) → couleur 2 → transparent. */
export function drawHalo(ctx: CanvasRenderingContext2D, w: number, h: number, state: BackdropState): void {
  const c = state.colors;
  const p = state.pulse;
  ctx.fillStyle = NP_BG;
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w * 0.5, h * HALO_CENTER_Y, 0, w * 0.5, h * HALO_CENTER_Y, Math.max(w, h) * 0.75);
  g.addColorStop(0, rgba(c[0], c[1], c[2], 0.26 + 0.12 * p));
  g.addColorStop(0.55, rgba(c[3], c[4], c[5], 0.08));
  g.addColorStop(1, rgba(c[3], c[4], c[5], 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Trois anneaux autour de la pochette, qui suivent la forme d'onde, tracés au calame. */
export function drawQalam(ctx: CanvasRenderingContext2D, w: number, h: number, state: BackdropState, dpr: number): void {
  drawHalo(ctx, w, h, state);
  const cx = w / 2;
  const cy = h * QALAM_CENTER_Y;
  const R = Math.min(w, h) * RING_RADIUS;
  const p = state.pulse;
  const c = state.colors;
  ctx.lineCap = 'round';
  for (let ri = 0; ri < QALAM_RINGS.length; ri++) {
    const { k, color, alpha } = QALAM_RINGS[ri];
    const rot = ringRotation(state.phase, ri);
    const a2 = ringAlpha(alpha, p);
    // Couleur opaque, la même pour tous les segments de l'anneau.
    ctx.strokeStyle = rgba(premixChannel(c[color * 3], a2), premixChannel(c[color * 3 + 1], a2), premixChannel(c[color * 3 + 2], a2), 1);
    const inner = ri === QALAM_RINGS.length - 1;
    // Chaque anneau lit la forme d'onde avec un décalage de 20 points.
    let theta = rot;
    let radius = ringRadius(R, k, state.ring[(ri * 20) % WAVE_POINTS], p);
    let x1 = cx + radius * Math.cos(theta);
    let y1 = cy + radius * Math.sin(theta);
    for (let i = 0; i < WAVE_POINTS; i++) {
      const nextTheta = ((i + 1) / WAVE_POINTS) * Math.PI * 2 + rot;
      radius = ringRadius(R, k, state.ring[(i + 1 + ri * 20) % WAVE_POINTS], p);
      const x2 = cx + radius * Math.cos(nextTheta);
      const y2 = cy + radius * Math.sin(nextTheta);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineWidth = qalamWidth(theta, p, dpr, inner);
      ctx.stroke();
      theta = nextTheta;
      x1 = x2;
      y1 = y2;
    }
  }
}

/** Neuf crêtes de dunes dans la moitié basse, qui avancent avec la phase. */
export function drawDunes(ctx: CanvasRenderingContext2D, w: number, h: number, state: BackdropState, dpr: number): void {
  drawHalo(ctx, w, h, state);
  const p = state.pulse;
  const ph = state.phase;
  const c = state.colors;
  ctx.lineWidth = 1.3 * dpr;
  for (let i = 0; i < DUNES; i++) {
    const base = h * (0.5 + i * 0.058);
    const amp = h * (0.012 + 0.05 * p * (1 - i / 12));
    const r = c[(i % 3) * 3];
    const g = c[(i % 3) * 3 + 1];
    const b = c[(i % 3) * 3 + 2];
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 6 * dpr) {
      const X = x / dpr; // en pixels CSS : même dessin quelle que soit la densité de l'écran
      const y =
        base +
        Math.sin(X * 0.0055 * (1 + i * 0.15) + ph * 0.5 * (1 + i * 0.08) + i) * h * 0.03 +
        Math.sin(X * 0.016 - ph * 1.1 + i * 2) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = rgba(r, g, b, 0.05 + i * 0.016);
    ctx.fill();
    ctx.strokeStyle = rgba(lighten(r, 0.25), lighten(g, 0.25), lighten(b, 0.25), 0.3 + 0.5 * p * (1 - i / 14));
    ctx.stroke();
  }
}
