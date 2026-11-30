import { coarseWave, posterFooter, wrapLines } from './poster';

describe('affiche d\'une prise', () => {
  // Mesure simplifiée : 10 px par caractère.
  const measure = (s: string) => s.length * 10;

  it('wrapLines coupe le titre en lignes qui tiennent', () => {
    expect(wrapLines('Nuit à Fès', 200, measure)).toEqual(['Nuit à Fès']);
    expect(wrapLines('Prise — Nuit à Fès', 100, measure)).toEqual(['Prise —', 'Nuit à Fès']);
  });

  it('wrapLines finit par « … » quand le titre est trop long', () => {
    const lines = wrapLines('un deux trois quatre cinq six', 110, measure, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
    expect(measure(lines[1])).toBeLessThanOrEqual(110);
  });

  it('posterFooter garde les infos présentes et ajoute la date', () => {
    const line = posterFooter(['96 BPM', null, 'Percus Chaâbi', false], new Date(2026, 10, 30));
    expect(line).toBe('96 BPM  ·  Percus Chaâbi  ·  30 novembre 2026');
  });

  it('coarseWave garde le pic de chaque groupe de barres', () => {
    expect(coarseWave([0.1, 0.9, 0.2, 0.4], 2)).toEqual([0.9, 0.4]);
    expect(coarseWave([], 3)).toEqual([0, 0, 0]);
  });
});
