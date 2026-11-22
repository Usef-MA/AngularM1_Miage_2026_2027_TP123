import { Track } from '../models/track.model';
import { matchesQuery, normalizeText, relationLabel, searchMine } from './search';

const t = (id: string, title: string, createdAt: string, originalName = `${id}.mp3`): Track => ({
  id, title, createdAt, originalName, mimeType: 'audio/mpeg', size: 1,
});

describe('search (recherche unique)', () => {
  it('normalizeText : sans accents, minuscules, espaces nettoyés', () => {
    expect(normalizeText('  Nuit à   FÈS ')).toBe('nuit a fes');
    expect(normalizeText('Chaâbi')).toBe('chaabi');
  });

  it('matchesQuery : chaque mot, dans n’importe quel ordre ; recherche vide = rien', () => {
    expect(matchesQuery('Nuit à Fès', 'fes')).toBe(true);
    expect(matchesQuery('Nuit à Fès', 'fès nuit')).toBe(true);
    expect(matchesQuery('Nuit à Fès', 'fes jour')).toBe(false);
    expect(matchesQuery('Nuit à Fès', '   ')).toBe(false);
  });

  it('searchMine : titre ou nom de fichier, plus récentes d’abord, limitées', () => {
    const mine = [t('a', 'Blues en La', '2026-11-01'), t('b', 'Gnaoua groove', '2026-11-03', 'blues-take.wav'), t('c', 'Chaâbi', '2026-11-02')];
    expect(searchMine(mine, 'blues').map((x) => x.id)).toEqual(['b', 'a']);
    expect(searchMine(mine, 'CHAABI').map((x) => x.id)).toEqual(['c']);
    expect(searchMine(mine, 'blues', 1)).toHaveLength(1);
  });

  it('relationLabel : l’état de la relation en mots', () => {
    expect(relationLabel('friend')).toBe('Dans ta halqa');
    expect(relationLabel('outgoing')).toBe('Invitation envoyée');
    expect(relationLabel('none')).toBe('');
  });
});
