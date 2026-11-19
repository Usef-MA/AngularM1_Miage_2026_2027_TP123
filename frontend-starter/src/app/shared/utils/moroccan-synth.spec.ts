import { crossfade, djFilter, INSTRUMENTS, noiseBuffer, playInstrument, pluckBuffer, riadImpulse } from './moroccan-synth';

/** Faux AudioContext : chaque nœud note quand il démarre. */
export function fakeAudioContext(currentTime = 2) {
  const started: { kind: string; at: number }[] = [];
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() });
  const node = (kind: string) => ({
    kind,
    gain: param(),
    frequency: param(),
    Q: param(),
    delayTime: param(),
    type: '',
    buffer: null as unknown,
    connect: vi.fn((n: unknown) => n),
    disconnect: vi.fn(),
    start: vi.fn((at: number) => started.push({ kind, at })),
    stop: vi.fn(),
  });
  const ctx = {
    currentTime,
    sampleRate: 8000,
    destination: node('destination'),
    resume: () => Promise.resolve(),
    createGain: () => node('gain'),
    createOscillator: () => node('oscillator'),
    createBiquadFilter: () => node('filter'),
    createBufferSource: () => node('buffer'),
    createDelay: () => node('delay'),
    createConvolver: () => node('convolver'),
    createBuffer: (channels: number, length: number) => ({ length, numberOfChannels: channels, copyToChannel: vi.fn() }),
  };
  return { ctx, started };
}

describe('moroccan-synth (instruments synthétisés)', () => {
  it('pluckBuffer : la bonne durée, reproductible, et la corde s’éteint', () => {
    const a = pluckBuffer(8000, 110, 1);
    expect(a).toHaveLength(8000);
    expect(Array.from(a.slice(0, 50))).toEqual(Array.from(pluckBuffer(8000, 110, 1).slice(0, 50)));
    const energy = (from: number, to: number) => a.slice(from, to).reduce((s, v) => s + v * v, 0);
    expect(energy(7000, 8000)).toBeLessThan(energy(0, 1000) / 4);
  });

  it('pluckBuffer : la période de la mémoire donne la note (110 Hz à 8 kHz ≈ 73 échantillons)', () => {
    const a = pluckBuffer(8000, 110, 0.1, 1); // sans amortissement : la forme se répète presque
    expect(Math.abs(a[73] - a[0])).toBeLessThan(Math.abs(a[36] - a[0]) + 1);
  });

  it('noiseBuffer reste entre -1 et 1 ; riadImpulse s’éteint vers la fin', () => {
    const n = noiseBuffer(1000);
    expect(n.every((v) => v >= -1 && v <= 1)).toBe(true);
    const [left, right] = riadImpulse(8000, 1);
    expect(left).toHaveLength(8000);
    const peak = (arr: Float32Array, from: number, to: number) => Math.max(...Array.from(arr.slice(from, to), Math.abs));
    expect(peak(left, 7600, 8000)).toBeLessThan(peak(left, 0, 400) / 10);
    expect(left[100]).not.toBe(right[100]); // stéréo : les deux canaux diffèrent
  });

  it('djFilter : gauche = passe-bas, centre = neutre, droite = passe-haut', () => {
    expect(djFilter(0)).toEqual({ type: 'allpass', frequency: 1000 });
    expect(djFilter(-1)).toEqual({ type: 'lowpass', frequency: 150 });
    expect(djFilter(1)).toEqual({ type: 'highpass', frequency: 6000 });
    expect(djFilter(-0.5).frequency).toBeLessThan(20000);
    expect(djFilter(-0.5).frequency).toBeGreaterThan(150);
  });

  it('crossfade : puissance constante (71 % / 71 % au centre)', () => {
    expect(crossfade(-1)).toEqual({ track: 1, table: 0 });
    expect(crossfade(1).track).toBeCloseTo(0);
    const middle = crossfade(0);
    expect(middle.track).toBeCloseTo(Math.SQRT1_2);
    expect(middle.track ** 2 + middle.table ** 2).toBeCloseTo(1);
  });

  it('16 instruments, identifiants uniques, 4 familles', () => {
    expect(INSTRUMENTS).toHaveLength(16);
    expect(new Set(INSTRUMENTS.map((i) => i.id)).size).toBe(16);
    expect(new Set(INSTRUMENTS.map((i) => i.family))).toEqual(new Set(['percussion', 'metal', 'guembri', 'melodie']));
  });

  it.each(INSTRUMENTS.map((i) => i.id))('« %s » se joue à l’heure demandée', (id) => {
    const { ctx, started } = fakeAudioContext(2);
    playInstrument(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode, id, 5);
    expect(started.length).toBeGreaterThan(0);
    expect(Math.min(...started.map((s) => s.at))).toBeCloseTo(5);
  });

  it('le roulement de qraqeb fait trois chocs rapprochés', () => {
    const { ctx, started } = fakeAudioContext();
    playInstrument(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode, 'qraqeb-roll', 1);
    expect(started.map((s) => s.at)).toEqual([1, 1.07, 1.12]);
  });
});
