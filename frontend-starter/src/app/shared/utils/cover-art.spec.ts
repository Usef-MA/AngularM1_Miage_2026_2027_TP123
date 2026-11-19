import { coverFor, hashString } from './cover-art';

describe('cover-art (pochettes générées)', () => {
  it('hashString est stable et distingue des textes proches', () => {
    expect(hashString('piste-1')).toBe(hashString('piste-1'));
    expect(hashString('piste-1')).not.toBe(hashString('piste-2'));
    expect(hashString('')).toBe(0x811c9dc5);
  });

  it('coverFor renvoie toujours la même pochette pour le même identifiant', () => {
    expect(coverFor('abc')).toEqual(coverFor('abc'));
  });

  it('coverFor produit un dégradé CSS avec une teinte valide', () => {
    const cover = coverFor('6740f1c2a9b3e1d2c3b4a596');
    expect(cover.hue).toBeGreaterThanOrEqual(0);
    expect(cover.hue).toBeLessThan(360);
    expect(cover.background).toContain('linear-gradient(');
    expect(cover.background).toContain(`hsl(${cover.hue} 70% 52%)`);
  });

  it('les pochettes varient d’une piste à l’autre', () => {
    const hues = new Set(Array.from({ length: 50 }, (_, i) => coverFor(`piste-${i}`).hue));
    expect(hues.size).toBeGreaterThan(30);
  });
});
