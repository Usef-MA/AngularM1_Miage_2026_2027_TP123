import { Track } from '../models/track.model';
import { appendUnique, stillLiked, takesWithOrigin } from './library';

const t = (id: string, title: string, createdAt: string, basedOn: string | null = null): Track => ({
  id, title, createdAt, basedOn, originalName: `${id}.wav`, mimeType: 'audio/wav', size: 1,
});

describe('library (Bibliothèque)', () => {
  it('takesWithOrigin : seulement les prises, plus récentes d’abord, avec le titre d’origine', () => {
    const mine = [
      t('a', 'Instru', '2026-11-01'),
      t('b', 'Prise 1', '2026-11-02', 'a'),
      t('c', 'Prise 2', '2026-11-05', 'x'),
      t('d', 'Prise 3', '2026-11-03', 'zzz'),
    ];
    const known = [t('x', 'Taliouine', '2026-10-01')];
    expect(takesWithOrigin(mine, known).map((p) => [p.track.title, p.origin])).toEqual([
      ['Prise 2', 'Taliouine'],
      ['Prise 3', null],
      ['Prise 1', 'Instru'],
    ]);
    expect(takesWithOrigin([t('a', 'Instru', '2026-11-01')])).toEqual([]);
  });

  it('stillLiked : une piste « désaimée » disparaît, sauf tant que les « J’aime » ne sont pas relus', () => {
    const items = [{ id: 'a' }, { id: 'b' }];
    expect(stillLiked(items, new Set(['b']), true)).toEqual([{ id: 'b' }]);
    expect(stillLiked(items, new Set(), false)).toEqual(items);
  });

  it('appendUnique : ajoute une page sans doublon', () => {
    expect(appendUnique([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'c' }]).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
});
