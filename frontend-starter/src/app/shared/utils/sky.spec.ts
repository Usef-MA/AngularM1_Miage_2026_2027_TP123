import { momentWord, skyFor, skyHour, starField } from './sky';

describe('ciel de la médina', () => {
  it('skyFor : aube, jour, coucher et nuit selon l\'heure', () => {
    expect([4, 5, 7, 8, 16, 17, 19, 20, 23, 0].map((h) => skyFor(h).phase)).toEqual(
      ['nuit', 'aube', 'aube', 'jour', 'jour', 'coucher', 'coucher', 'nuit', 'nuit', 'nuit'],
    );
    expect(skyFor(12).ink).toBe('dark'); // texte foncé sur le ciel clair de midi
    expect(skyFor(22).body.kind).toBe('lune');
  });

  it('le soleil traverse le ciel pendant la journée (plus haut à midi)', () => {
    const [morning, noon, late] = [8, 12, 16].map((h) => skyFor(h).body);
    expect(morning.x).toBeLessThan(noon.x);
    expect(noon.x).toBeLessThan(late.x);
    expect(noon.y).toBeLessThan(morning.y);
  });

  it('momentWord : le mot du moment', () => {
    expect([7, 14, 19, 2].map(momentWord)).toEqual(['Ce matin', 'Cet après-midi', 'Ce soir', 'Cette nuit']);
  });

  it('starField : étoiles reproductibles, au-dessus des toits', () => {
    const stars = starField(30);
    expect(stars).toEqual(starField(30));
    expect(stars.every((s) => s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 60)).toBe(true);
  });

  it('skyHour : ?heure=6 force l\'heure, sinon l\'heure réelle', () => {
    const now = new Date(2026, 10, 30, 18, 30);
    expect(skyHour('?heure=6', now)).toBe(6);
    expect(skyHour('', now)).toBe(18);
    expect(skyHour('?heure=25', now)).toBe(18);
    expect(skyHour('?heure=', now)).toBe(18);
  });
});
