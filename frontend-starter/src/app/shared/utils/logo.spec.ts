import { barHeight, breathingLevel, LOGO_BAR_FLOOR, LOGO_BARS } from './logo';

describe('logo Bab Agnaou', () => {
  it('trois barres qui tiennent dans l’arche intérieure', () => {
    expect(LOGO_BARS.length).toBe(3);
    for (const bar of LOGO_BARS) {
      expect(bar.x).toBeGreaterThanOrEqual(33);
      expect(bar.x + 4.5).toBeLessThanOrEqual(67);
      expect(LOGO_BAR_FLOOR - barHeight(bar.base, 1)).toBeGreaterThan(41); // sous le haut de l'arche (y = 41)
    }
  });

  it('barHeight : base × (0,45 + 0,9 × niveau), niveau borné entre 0 et 1', () => {
    expect(barHeight(20, 0)).toBeCloseTo(9);
    expect(barHeight(20, 1)).toBeCloseTo(27);
    expect(barHeight(20, 0.5)).toBeCloseTo(18);
    expect(barHeight(20, 3)).toBeCloseTo(27);
    expect(barHeight(20, -1)).toBeCloseTo(9);
  });

  it('breathingLevel : reste entre 0,25 et 0,75 et décale les barres', () => {
    for (let t = 0; t < 10; t += 0.37) {
      for (let i = 0; i < 3; i++) {
        const level = breathingLevel(t, i);
        expect(level).toBeGreaterThanOrEqual(0.25);
        expect(level).toBeLessThanOrEqual(0.75);
      }
    }
    expect(breathingLevel(1, 0)).not.toBeCloseTo(breathingLevel(1, 1));
  });
});
