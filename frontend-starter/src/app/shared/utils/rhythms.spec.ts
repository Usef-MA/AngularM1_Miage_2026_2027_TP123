import { emptyGrid, gridFromRhythm, LANES, PAD_KEYS, RHYTHMS, scheduleSteps, stepDuration } from './rhythms';

describe('rhythms (séquenceur)', () => {
  it.each(RHYTHMS.map((r) => [r.label, r] as const))('%s : chaque ligne a le bon nombre de pas, en « x » et « . »', (_label, rhythm) => {
    for (const line of Object.values(rhythm.pattern)) {
      expect(line).toHaveLength(rhythm.steps);
      expect(line).toMatch(/^[x.]+$/);
    }
  });

  it('le Gnaoua est ternaire (12 pas), les autres en 16 pas', () => {
    expect(RHYTHMS.find((r) => r.id === 'gnaoua')?.steps).toBe(12);
    expect(RHYTHMS.filter((r) => r.id !== 'gnaoua').every((r) => r.steps === 16)).toBe(true);
  });

  it('gridFromRhythm coche les « x » ; les autres lignes restent vides', () => {
    const grid = gridFromRhythm(RHYTHMS[0]);
    expect(Object.keys(grid)).toEqual(LANES);
    expect(grid['qraqeb'].map((on) => (on ? 'x' : '.')).join('')).toBe('x.xx.xx.xx.x');
    expect(grid['tek'].every((on) => !on)).toBe(true);
    expect(emptyGrid(16)['doum']).toHaveLength(16);
  });

  it('stepDuration : une double croche à 120 BPM = 0,125 s ; 12 pas = croches de 12/8', () => {
    expect(stepDuration(120, 16)).toBe(0.125);
    expect(stepDuration(120, 12)).toBeCloseTo(1 / 6);
  });

  it('scheduleSteps programme les pas des 100 prochaines ms et boucle sur la mesure', () => {
    const plan = scheduleSteps(0, 0, 15, 120, 16, 0.2);
    expect(plan.due).toEqual([
      { time: 0, step: 15 },
      { time: 0.125, step: 0 },
    ]);
    expect(plan.step).toBe(1);
  });

  it('16 touches de clavier différentes pour les pads', () => {
    expect(new Set(PAD_KEYS.map((k) => k.code)).size).toBe(16);
  });
});
