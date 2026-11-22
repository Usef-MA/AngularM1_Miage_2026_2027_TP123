import {
  advancePhase,
  approach,
  backdropMode,
  createBackdropState,
  drawBackdrop,
  lighten,
  lowBand,
  nextPrevLow,
  nextPulse,
  premix,
  qalamWidth,
  ringRadius,
  ringRotation,
  setTargets,
  stepBackdrop,
  WAVE_POINTS,
} from './backdrop';

describe('fond F3 « Selon le tempo »', () => {
  it('backdropMode : dunes sous 90 BPM, qalam à partir de 90 ou sans tempo', () => {
    expect(backdropMode(74)).toBe('dunes');
    expect(backdropMode(89)).toBe('dunes');
    expect(backdropMode(90)).toBe('qalam');
    expect(backdropMode(124)).toBe('qalam');
    expect(backdropMode(null)).toBe('qalam');
  });

  it('advancePhase : la phase compte des battements', () => {
    expect(advancePhase(0, 1, 120)).toBeCloseTo(2);
    expect(advancePhase(3, 0.5, 60)).toBeCloseTo(3.5);
    expect(advancePhase(0, 0.6, null)).toBeCloseTo(1); // 100 BPM par défaut
  });

  it('lowBand : moyenne des bins 1 à 7, entre 0 et 1', () => {
    const freq = new Uint8Array(256);
    expect(lowBand(freq)).toBe(0);
    freq.fill(255, 1, 8);
    freq[0] = 0;
    expect(lowBand(freq)).toBeCloseTo(1);
  });

  it('nextPulse / nextPrevLow : monte sur une attaque, retombe de 10 % par image', () => {
    expect(nextPulse(0, 0.5, 0)).toBeCloseTo(2.5 + 0.125);
    expect(nextPulse(1, 0, 0)).toBeCloseTo(0.9);
    expect(nextPulse(0.1, 0.4, 0.4)).toBeCloseTo(0.1);
    expect(nextPrevLow(1, 0)).toBeCloseTo(0.6);
    expect(nextPrevLow(0, 1)).toBeCloseTo(0.4);
  });

  it('lighten / approach : éclaircir de 18 %, transition d’environ 1,5 s', () => {
    expect(lighten(0)).toBeCloseTo(45.9);
    expect(lighten(255)).toBe(255);
    expect(approach(0, 100, 0.1)).toBeCloseTo(22);
    expect(approach(0, 100, 1)).toBe(100);
  });

  it('ringRotation : un tour en 16 battements, sens alterné', () => {
    expect(ringRotation(4, 0)).toBeCloseTo(Math.PI / 2);
    expect(ringRotation(4, 1)).toBeCloseTo(-Math.PI / 2);
    expect(ringRotation(16, 0)).toBeCloseTo(0);
  });

  it('ringRadius et qalamWidth : formules de la fiche', () => {
    expect(ringRadius(100, 1.14, 0, 0)).toBeCloseTo(114);
    expect(ringRadius(100, 1, 1, 1)).toBeCloseTo(142);
    expect(qalamWidth(Math.PI / 4, 0, 1)).toBeCloseTo(0.7 * 0.55); // dans l'axe de la plume : fin
    expect(qalamWidth((3 * Math.PI) / 4, 1, 2)).toBeCloseTo(2 * 9.2 * 1.45); // en travers : large
  });

  it('premix : couleur opaque mélangée au fond sombre', () => {
    expect(premix(255, 255, 255, 1)).toBe('rgb(255, 255, 255)');
    expect(premix(255, 255, 255, 0)).toBe('rgb(13, 10, 9)');
  });

  it('setTargets + stepBackdrop : couleurs de la pochette, onde bouclée, sans tampon recréé', () => {
    const state = createBackdropState();
    const buffers = [state.colors, state.freq, state.wave, state.ring];
    setTargets(state, ['#000000', '#ffffff', '#b5412c'], true);
    expect(state.colors[0]).toBeCloseTo(45.9);
    expect(state.colors[3]).toBe(255);

    state.bpm = 120;
    for (let i = 0; i < state.wave.length; i++) state.wave[i] = 128 + Math.round(60 * Math.sin(i / 9));
    state.freq.fill(200, 1, 8);
    stepBackdrop(state, 0.5, true);
    expect(state.phase).toBeCloseTo(1);
    expect(state.pulse).toBeGreaterThan(0);
    expect(state.ring.length).toBe(WAVE_POINTS);
    expect(state.ring[0]).toBeCloseTo(state.ring[WAVE_POINTS - 1]);
    expect([state.colors, state.freq, state.wave, state.ring]).toEqual(buffers);
    buffers.forEach((buffer, i) => expect(buffer).toBe([state.colors, state.freq, state.wave, state.ring][i]));

    stepBackdrop(state, 0.016, false); // plus de son : l'onde est plate
    expect(state.ring.every((v) => v === 0)).toBe(true);
  });

  it('drawBackdrop : anneaux (3 × 128 traits) en qalam, 9 dunes sous 90 BPM', () => {
    const calls = { stroke: 0, fill: 0 };
    const gradient = { addColorStop: () => undefined };
    const ctx: Record<string, unknown> = { createRadialGradient: () => gradient };
    for (const name of ['fillRect', 'beginPath', 'moveTo', 'lineTo', 'closePath']) ctx[name] = () => undefined;
    ctx['stroke'] = () => calls.stroke++;
    ctx['fill'] = () => calls.fill++;
    const state = createBackdropState();
    setTargets(state, ['#2650a0', '#e0a21b', '#b5412c'], true);

    state.bpm = 124;
    drawBackdrop(ctx as unknown as CanvasRenderingContext2D, 800, 600, state, 1);
    expect(calls).toEqual({ stroke: 3 * WAVE_POINTS, fill: 0 });

    calls.stroke = calls.fill = 0;
    state.bpm = 74;
    drawBackdrop(ctx as unknown as CanvasRenderingContext2D, 800, 600, state, 1);
    expect(calls).toEqual({ stroke: 9, fill: 9 });
  });
});
