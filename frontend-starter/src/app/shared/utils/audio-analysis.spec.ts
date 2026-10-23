import { computeWaveform, levelFromSamples, spectrumBars } from './audio-analysis';

describe('audio-analysis', () => {
  it('computeWaveform() donne une valeur par tranche, la plus forte valant 1', () => {
    // 4 tranches de 2 échantillons : silence, faible, fort, faible (négatif).
    const left = new Float32Array([0, 0, 0.25, 0.25, 0.5, -0.5, -0.25, 0.25]);

    expect(computeWaveform([left], 4)).toEqual([0, 0.25, 1, 0.25]);
  });

  it('computeWaveform() mélange les canaux gauche et droit', () => {
    const left = new Float32Array([0.5, 0.5]);
    const right = new Float32Array([0, 0]);

    // Une seule tranche : (0,25 + 0,25 + 0 + 0) / 4 → seule tranche donc 1.
    expect(computeWaveform([left, right], 1)).toEqual([1]);
    expect(computeWaveform([], 10)).toEqual([]);
  });

  it('levelFromSamples() : silence = 0, plein volume = 1, -30 dB = moitié', () => {
    expect(levelFromSamples(new Float32Array(128))).toBe(0);
    expect(levelFromSamples(new Float32Array(128).fill(1))).toBe(1);
    // -30 dB correspond à une amplitude de 10^(-30/20) ≈ 0,0316.
    expect(levelFromSamples(new Float32Array(128).fill(Math.pow(10, -30 / 20)))).toBeCloseTo(0.5);
  });

  it('spectrumBars() place un son grave dans les premières barres', () => {
    // 1024 cases de fréquence pour 48 kHz : chaque case couvre 23,4 Hz.
    const data = new Uint8Array(1024);
    data[4] = 255; // ≈ 94 Hz, un son grave

    const bars = spectrumBars(data, 48000, 10);

    expect(bars).toHaveLength(10);
    expect(bars[1]).toBe(1);
    expect(bars.slice(3).every((bar) => bar === 0)).toBe(true);
  });
});
