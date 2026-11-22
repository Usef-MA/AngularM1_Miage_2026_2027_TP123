import { khatamPath, khatamPoints, KHATAM_INNER, starAngle } from './khatam';

describe('khatam (étoile à 8 branches)', () => {
  it('16 sommets : 8 pointes au rayon r, 8 creux au rayon intérieur', () => {
    const points = khatamPoints(0, 0, 10);
    expect(points.length).toBe(16);
    points.forEach(([x, y], i) => expect(Math.hypot(x, y)).toBeCloseTo(i % 2 ? 10 * KHATAM_INNER : 10));
    expect(points[0][0]).toBeCloseTo(0);
    expect(points[0][1]).toBeCloseTo(-10); // première pointe en haut
  });

  it('chemin SVG fermé', () => {
    const d = khatamPath(12, 12, 9);
    expect(d.startsWith('M12.00 3.00')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(d.split('L').length).toBe(16);
  });

  it('starAngle (M4) : 0° au minimum, 270° au maximum, 135° au milieu', () => {
    expect(starAngle(0, 0, 1)).toBe(0);
    expect(starAngle(1, 0, 1)).toBeCloseTo(270);
    expect(starAngle(0, -12, 12)).toBeCloseTo(135);
    expect(starAngle(5, 0, 1)).toBeCloseTo(270);
    expect(starAngle(3, 3, 3)).toBe(0);
  });
});
