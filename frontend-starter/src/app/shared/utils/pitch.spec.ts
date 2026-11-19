import { detectPitch, inTune, nearestString, noteFromFrequency } from './pitch';

const RATE = 48000;
/** Une « corde » : une sinusoïde avec deux harmoniques, comme un vrai son de guitare. */
function string(frequency: number, size = 4096, amplitude = 0.5): Float32Array {
  return Float32Array.from({ length: size }, (_, i) => {
    const t = i / RATE;
    return amplitude * (Math.sin(2 * Math.PI * frequency * t) + 0.5 * Math.sin(4 * Math.PI * frequency * t) + 0.25 * Math.sin(6 * Math.PI * frequency * t)) / 1.75;
  });
}

describe('pitch (accordeur)', () => {
  it.each([
    ['Mi grave', 82.41],
    ['La', 110],
    ['Ré', 146.83],
    ['Sol', 196],
    ['Si', 246.94],
    ['Mi aigu', 329.63],
  ])('détecte la corde %s (%f Hz) à moins de 0,5 % près', (_name, frequency) => {
    const found = detectPitch(string(frequency), RATE)!;
    expect(Math.abs(found - frequency) / frequency).toBeLessThan(0.005);
  });

  it('silence ou bruit : pas de note', () => {
    expect(detectPitch(new Float32Array(4096), RATE)).toBeNull();
    let seed = 1;
    const noise = Float32Array.from({ length: 4096 }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6);
    expect(detectPitch(noise, RATE)).toBeNull();
  });

  it('noteFromFrequency : La 440 juste, 446 Hz trop haut de 23 centièmes', () => {
    expect(noteFromFrequency(440)).toEqual({ name: 'La', octave: 4, cents: 0, target: 440 });
    const sharp = noteFromFrequency(446);
    expect(sharp.name).toBe('La');
    expect(sharp.cents).toBe(23);
    expect(noteFromFrequency(82.41)).toMatchObject({ name: 'Mi', octave: 2 });
    expect(noteFromFrequency(261.63)).toMatchObject({ name: 'Do', octave: 4 });
  });

  it('nearestString et inTune', () => {
    expect(nearestString(112).name).toBe('La');
    expect(nearestString(80).name).toBe('Mi grave');
    expect(nearestString(320).name).toBe('Mi aigu');
    expect(inTune(4)).toBe(true);
    expect(inTune(-6)).toBe(false);
  });
});
