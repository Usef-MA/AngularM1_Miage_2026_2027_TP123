import { FeedItem } from '../models/social.model';
import { dayLabel, describeFeed, groupByDay } from './feed';

const base = { at: '', user: { id: 'u2', name: 'Karim' }, track: { id: 't', title: 'Blues' } };

describe('feed (activité de la halqa)', () => {
  it('describeFeed : une phrase par type d’activité', () => {
    expect(describeFeed({ ...base, type: 'take' })).toContain('a enregistré une prise');
    expect(describeFeed({ ...base, type: 'share' })).toBe('a partagé « Blues » avec toi');
    expect(describeFeed({ ...base, type: 'track' })).toBe('a publié « Blues »');
    expect(describeFeed({ ...base, type: 'comment', comment: { id: 'c', time: 92, text: 'ok' } })).toContain('à 1:32');
  });

  it('dayLabel : aujourd’hui, hier, puis la date', () => {
    const now = new Date(2026, 10, 22, 15, 0);
    expect(dayLabel(new Date(2026, 10, 22, 0, 30).toISOString(), now)).toBe('Aujourd’hui');
    expect(dayLabel(new Date(2026, 10, 21, 23, 59).toISOString(), now)).toBe('Hier');
    expect(dayLabel(new Date(2026, 10, 18, 12, 0).toISOString(), now)).toBe('18 nov.');
  });

  it('groupByDay : garde l’ordre et regroupe les jours consécutifs', () => {
    const now = new Date(2026, 10, 22, 15, 0);
    const at = (d: number, h: number) => new Date(2026, 10, d, h).toISOString();
    const items: FeedItem[] = [
      { ...base, type: 'share', at: at(22, 12) },
      { ...base, type: 'track', at: at(22, 9) },
      { ...base, type: 'take', at: at(21, 20) },
      { ...base, type: 'track', at: at(19, 8) },
    ];
    expect(groupByDay(items, now).map((g) => [g.label, g.items.length])).toEqual([['Aujourd’hui', 2], ['Hier', 1], ['19 nov.', 1]]);
    expect(groupByDay([], now)).toEqual([]);
  });
});
