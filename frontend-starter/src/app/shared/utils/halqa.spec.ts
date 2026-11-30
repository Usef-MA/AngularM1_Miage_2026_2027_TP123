import { FeedItem, Person } from '../models/social.model';
import { PublicTrack } from '../models/track.model';
import { GLAZES } from './cover-tiles';
import { circleSeats, friendStats, personColor, statsLine } from './halqa';

const person = (id: string, name: string): Person => ({ id, name, requestId: 'r-' + id });
const track = (ownerId: string): PublicTrack => ({ ownerId } as PublicTrack);
const feed = (userId: string, at: string): FeedItem =>
  ({ type: 'share', at, user: { id: userId, name: userId }, track: { id: 't', title: 't' } }) as FeedItem;

describe('halqa (page Tes gens)', () => {
  it('circleSeats place la première personne en haut puis tourne autour du centre', () => {
    expect(circleSeats(0)).toEqual([]);
    const [top, right, bottom, left] = circleSeats(4, 40);
    expect(top).toEqual({ x: 50, y: 10 });
    expect(right).toEqual({ x: 90, y: 50 });
    expect(bottom).toEqual({ x: 50, y: 90 });
    expect(left).toEqual({ x: 10, y: 50 });
  });

  it('personColor donne toujours le même émail pour un nom, sans tenir compte des majuscules', () => {
    expect(personColor('Sanaa')).toBe(personColor(' sanaa '));
    expect(GLAZES.map((g) => g.hex)).toContain(personColor('Karim'));
    // Les prénoms de la démo ne doivent pas tous avoir la même couleur.
    expect(new Set(['Leo', 'Sanaa', 'Amine', 'Karim'].map(personColor)).size).toBeGreaterThan(2);
  });

  it('friendStats compte les pistes partagées par ami et garde sa dernière activité', () => {
    const stats = friendStats(
      [person('a', 'Amine'), person('k', 'Karim')],
      [track('a'), track('a'), track('inconnu')],
      [feed('a', '2026-11-20T10:00:00Z'), feed('a', '2026-11-22T10:00:00Z'), feed('x', '2026-11-29T10:00:00Z')],
    );
    expect(stats.get('a')).toEqual({ sharedWithMe: 2, lastActivity: '2026-11-22T10:00:00Z' });
    expect(stats.get('k')).toEqual({ sharedWithMe: 0, lastActivity: null });
    expect(stats.has('x')).toBe(false);
  });

  it('statsLine résume en français, au singulier ou au pluriel', () => {
    const now = new Date('2026-11-30T12:00:00');
    expect(statsLine(undefined)).toBe('Rien partagé avec toi pour l’instant');
    expect(statsLine({ sharedWithMe: 1, lastActivity: '2026-11-29T09:00:00' }, now)).toBe('1 piste partagée avec toi · actif hier');
    expect(statsLine({ sharedWithMe: 3, lastActivity: '2026-11-30T09:00:00' }, now)).toBe('3 pistes partagées avec toi · actif aujourd’hui');
    expect(statsLine({ sharedWithMe: 0, lastActivity: '2026-11-22T09:00:00' }, now)).toBe('Rien partagé avec toi pour l’instant · actif le 22 nov.');
  });
});
