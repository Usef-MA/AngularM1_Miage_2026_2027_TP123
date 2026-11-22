import { detectBpm, mixToMono, validBpm } from './tempo';

const RATE = 22050;

/** Signal de clics : une courte impulsion à chaque temps, sur `seconds` secondes. */
function clicks(bpm: number, seconds = 30): Float32Array {
  const data = new Float32Array(RATE * seconds);
  const period = (60 / bpm) * RATE;
  for (let beat = 0; beat * period < data.length; beat++) {
    const start = Math.round(beat * period);
    for (let i = 0; i < 200 && start + i < data.length; i++) data[start + i] = Math.sin(i * 0.6) * (1 - i / 200);
  }
  return data;
}

describe('detectBpm (tempo)', () => {
  for (const bpm of [96, 124, 74]) {
    it(`trouve ${bpm} BPM à ±2 près sur un signal de clics`, () => {
      expect(Math.abs(detectBpm(clicks(bpm), RATE) - bpm)).toBeLessThanOrEqual(2);
    });
  }

  it('mixToMono : moyenne des canaux, coupée à la durée demandée', () => {
    const left = new Float32Array([1, 1, 1, 1]);
    const right = new Float32Array([0, 1, 0, 1]);
    expect([...mixToMono([left, right], 2, 1)]).toEqual([0.5, 1]);
    expect(mixToMono([left], 2, 60).length).toBe(4);
    expect(mixToMono([], 2).length).toBe(0);
  });

  it('validBpm : garde 40 à 220, arrondi', () => {
    expect(validBpm(96.4)).toBe(96);
    expect(validBpm(39)).toBeNull();
    expect(validBpm(221)).toBeNull();
    expect(validBpm(Number.NaN)).toBeNull();
  });
});
