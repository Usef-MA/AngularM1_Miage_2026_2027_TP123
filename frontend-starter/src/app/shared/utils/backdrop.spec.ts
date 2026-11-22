import {
  advancePhase,
  approach,
  backdropMode,
  createBackdropState,
  drawBackdrop,
  idlePulse,
  lighten,
  lowBand,
  nextPrevLow,
  nextPulse,
  premixChannel,
  QALAM_RINGS,
  qalamWidth,
  ringAlpha,
  ringRadius,
  ringRotation,
  rgba,
  setTargets,
  stepBackdrop,
  WAVE_POINTS,
} from './backdrop';

/** Faux contexte 2D qui note chaque trait (couleur, épaisseur) et chaque remplissage. */
function fakeContext() {
  const strokes: { style: unknown; width: unknown }[] = [];
  const fills: unknown[] = [];
  const stops: [number, string][] = [];
  const ctx: Record<string, unknown> = {
    createRadialGradient: () => ({ addColorStop: (o: number, c: string) => stops.push([o, c]) }),
  };
  for (const name of ['fillRect', 'beginPath', 'moveTo', 'lineTo', 'closePath']) ctx[name] = () => undefined;
  ctx['stroke'] = () => strokes.push({ style: ctx['strokeStyle'], width: ctx['lineWidth'] });
  ctx['fill'] = () => fills.push(ctx['fillStyle']);
  return { ctx: ctx as unknown as CanvasRenderingContext2D, strokes, fills, stops };
}

describe('fond F3 « Selon le tempo » (identique au cahier)', () => {
  it('backdropMode : dunes sous 90 BPM, qalam à partir de 90 ou sans tempo', () => {
    expect(backdropMode(74)).toBe('dunes');
    expect(backdropMode(89)).toBe('dunes');
    expect(backdropMode(90)).toBe('qalam');
    expect(backdropMode(124)).toBe('qalam');
    expect(backdropMode(null)).toBe('qalam');
  });

  it('advancePhase : la phase compte des battements (vitesse = tempo)', () => {
    expect(advancePhase(0, 1, 120)).toBeCloseTo(2);
    expect(advancePhase(3, 0.5, 60)).toBeCloseTo(3.5);
    expect(advancePhase(0, 0.6, null)).toBeCloseTo(1); // 100 BPM par défaut
  });

  it('lowBand, nextPulse, nextPrevLow : respiration sur les basses, sans borne', () => {
    const freq = new Uint8Array(256);
    freq.fill(255, 1, 8);
    expect(lowBand(freq)).toBeCloseTo(1);
    expect(nextPulse(0, 0.5, 0)).toBeCloseTo(2.625); // une forte attaque dépasse 1, comme dans le cahier
    expect(nextPulse(1, 0, 0)).toBeCloseTo(0.9);
    expect(nextPrevLow(1, 0)).toBeCloseTo(0.6);
  });

  it('idlePulse : sans son, pic au début de chaque battement', () => {
    expect(idlePulse(0)).toBeCloseTo(0.75);
    expect(idlePulse(3)).toBeCloseTo(0.75);
    expect(idlePulse(0.999)).toBeCloseTo(0.15);
  });

  it('couleurs : éclaircies de 18 %, fondu d’environ 1,5 s', () => {
    expect(lighten(0)).toBeCloseTo(45.9);
    expect(approach(0, 100, 0.05)).toBeCloseTo(11);
    const state = createBackdropState();
    setTargets(state, ['#000000', '#000000', '#000000'], true);
    setTargets(state, ['#ffffff', '#ffffff', '#ffffff']);
    for (let t = 0; t < 1.5; t += 1 / 60) stepBackdrop(state, 1 / 60, false);
    expect(state.colors[0]).toBeGreaterThan(240); // ~96 % du chemin après 1,5 s
    expect(state.colors[0]).toBeLessThan(255);
  });

  it('anneaux : rayons, couleurs, opacités et sens du cahier', () => {
    expect(QALAM_RINGS.map((r) => [r.k, r.color, r.alpha, r.dir])).toEqual([
      [1.32, 1, 0.55, -1],
      [1.14, 2, 0.7, 1],
      [1, 0, 1, -1],
    ]);
    expect(ringRotation(4, 0)).toBeCloseTo(-Math.PI / 2);
    expect(ringRotation(4, 1)).toBeCloseTo(Math.PI / 2 + 1);
    expect(ringRotation(16, 2)).toBeCloseTo(-Math.PI * 2 + 2);
    expect(ringRadius(100, 1.14, 0, 0)).toBeCloseTo(114);
    expect(ringRadius(100, 1, 1, 1)).toBeCloseTo(142);
  });

  it('épaisseur du calame : fine à 45°, large en travers, 70 % pour les anneaux extérieurs', () => {
    expect(qalamWidth(Math.PI / 4, 0, 1)).toBeCloseTo(0.7 * 0.55);
    expect(qalamWidth((3 * Math.PI) / 4, 1, 2)).toBeCloseTo(2 * 9.2 * 1.45);
    expect(qalamWidth((3 * Math.PI) / 4, 1, 2, false)).toBeCloseTo(2 * 9.2 * 1.45 * 0.7);
  });

  it('traits opaques : couleur pré-mélangée avec le fond (13), opacité qui respire', () => {
    expect(premixChannel(255, 1)).toBe(255);
    expect(premixChannel(255, 0)).toBe(13);
    expect(ringAlpha(0.55, 0)).toBeCloseTo(0.33);
    expect(ringAlpha(1, 1)).toBe(1);
    expect(rgba(10.4, 20.6, 30, 1)).toBe('rgba(10,21,30,1)');
  });

  it('stepBackdrop : vraie forme d’onde pendant la lecture, synthétique sinon, dt limité à 0,05 s', () => {
    const state = createBackdropState();
    state.bpm = 120;
    const buffers = [state.colors, state.freq, state.wave, state.ring];
    for (let i = 0; i < state.wave.length; i++) state.wave[i] = i % 4 === 0 ? 192 : 0;
    state.freq.fill(200, 1, 8);
    stepBackdrop(state, 1, true);
    expect(state.phase).toBeCloseTo(0.1); // 0,05 s à 120 BPM
    expect(state.ring[5]).toBeCloseTo(0.5); // 1 point sur 4 : (192 − 128) / 128
    expect(state.pulse).toBeGreaterThan(0);

    stepBackdrop(state, 0.05, false);
    expect(state.pulse).toBeCloseTo(idlePulse(state.phase));
    expect(state.ring.some((v) => v !== 0)).toBe(true);
    [state.colors, state.freq, state.wave, state.ring].forEach((buffer, i) => expect(buffer).toBe(buffers[i]));
  });

  it('qalam : 3 × 128 traits opaques, anneau intérieur plus épais, halo couleur 1 → couleur 2', () => {
    const { ctx, strokes, fills, stops } = fakeContext();
    const state = createBackdropState();
    setTargets(state, ['#2650a0', '#e0a21b', '#b5412c'], true);
    state.bpm = 124;
    drawBackdrop(ctx, 800, 600, state, 1);
    expect(strokes.length).toBe(3 * WAVE_POINTS);
    expect(fills.length).toBe(0);
    for (const { style } of strokes) expect(style).toMatch(/,1\)$/); // opaques : pas de « perles »
    // Un seul style par anneau : pas de variation de couleur entre segments.
    expect(new Set(strokes.map((s) => s.style)).size).toBe(3);
    const maxWidth = (from: number) => Math.max(...strokes.slice(from, from + WAVE_POINTS).map((s) => Number(s.width)));
    expect(maxWidth(2 * WAVE_POINTS)).toBeGreaterThan(maxWidth(0));
    expect(stops.map(([offset]) => offset)).toEqual([0, 0.55, 1]);
    expect(stops[2][1]).toMatch(/,0\)$/);
  });

  it('dunes : 9 crêtes remplies (translucides) et soulignées sous 90 BPM', () => {
    const { ctx, strokes, fills } = fakeContext();
    const state = createBackdropState();
    setTargets(state, ['#2650a0', '#e0a21b', '#b5412c'], true);
    state.bpm = 74;
    drawBackdrop(ctx, 800, 600, state, 1);
    expect(fills.length).toBe(9);
    expect(strokes.length).toBe(9);
    expect(fills[0]).toMatch(/,0\.05\)$/);
    expect(fills[8]).toMatch(/,0\.178\)$/);
  });
});
