import { clampRate, formatRate, loopTarget, makeLoop, nextTrainerRate } from './practice';

describe('practice (outils de pratique)', () => {
  it('clampRate : bornes 50 % – 125 %, pas de 5 %', () => {
    expect(clampRate(1)).toBe(1);
    expect(clampRate(0.8333)).toBe(0.85);
    expect(clampRate(0.2)).toBe(0.5);
    expect(clampRate(3)).toBe(1.25);
    expect(clampRate(NaN)).toBe(1);
  });

  it('makeLoop : repères dans n’importe quel ordre, 1 seconde minimum', () => {
    expect(makeLoop(42, 70)).toEqual({ start: 42, end: 70 });
    expect(makeLoop(70, 42)).toEqual({ start: 42, end: 70 });
    expect(makeLoop(10, 10.5)).toBeNull();
    expect(makeLoop(-2, 5)).toEqual({ start: 0, end: 5 });
  });

  it('loopTarget : retour à A quand on atteint B ou qu’on est avant A', () => {
    const loop = { start: 42, end: 70 };
    expect(loopTarget(50, loop)).toBeNull();
    expect(loopTarget(70, loop)).toBe(42);
    expect(loopTarget(71.3, loop)).toBe(42);
    expect(loopTarget(10, loop)).toBe(42);
    expect(loopTarget(50, null)).toBeNull();
  });

  it('nextTrainerRate : +5 % par tour, plafonné à 100 %', () => {
    expect(nextTrainerRate(0.7)).toBe(0.75);
    expect(nextTrainerRate(0.95)).toBe(1);
    expect(nextTrainerRate(1)).toBe(1);
    expect(nextTrainerRate(1.1)).toBe(1.1); // déjà plus vite : on ne touche pas
  });

  it('formatRate affiche un pourcentage', () => {
    expect(formatRate(0.75)).toBe('75 %');
    expect(formatRate(1)).toBe('100 %');
  });
});
