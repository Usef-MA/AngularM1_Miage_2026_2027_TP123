import { Track } from '../models/track.model';
import { instruLine, pickInstrus } from './instrus';

const t = (id: string, createdAt: string, extra: Partial<Track & { ownerName: string }> = {}) => ({
  id, title: id, createdAt, originalName: '', mimeType: '', size: 1, ...extra,
});

describe('instrus (Studio > Record)', () => {
  it('pas de prises, pas de doublons, tempo connu d’abord puis les plus récentes', () => {
    const list = pickInstrus([
      t('a', '2026-11-01', { ownerId: 'me' }),
      t('b', '2026-11-05', { ownerId: 'o', ownerName: 'Sanaa', bpm: 82 }),
      t('c', '2026-11-06', { ownerId: 'me', basedOn: 'b' }),
      t('b', '2026-11-05', { ownerId: 'o', ownerName: 'Sanaa', bpm: 82 }),
      t('d', '2026-11-03', { ownerId: 'o', ownerName: 'Karim', bpm: 140 }),
      t('e', '2026-11-04', { ownerId: 'o', ownerName: 'Amine' }),
    ], 'me');
    expect(list.map((i) => i.track.id)).toEqual(['b', 'd', 'e', 'a']);
    expect(list.map((i) => i.owner)).toEqual(['Sanaa', 'Karim', 'Amine', 'Toi']);
  });

  it('limite le nombre d’instrus', () => {
    expect(pickInstrus([t('a', '1'), t('b', '2'), t('c', '3')], undefined, 2)).toHaveLength(2);
  });

  it('instruLine : propriétaire et tempo', () => {
    expect(instruLine({ track: t('a', '1', { bpm: 82 }), owner: 'Sanaa' })).toBe('Sanaa · 82 BPM');
    expect(instruLine({ track: t('a', '1'), owner: 'Toi' })).toBe('Toi · tempo inconnu');
  });
});
