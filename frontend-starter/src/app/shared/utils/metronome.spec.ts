import { beatDuration, clampBpm, scheduleBeats, tapTempo } from './metronome';

describe('metronome', () => {
  it('clampBpm : 40 à 240, entier', () => {
    expect(clampBpm(92.6)).toBe(93);
    expect(clampBpm(10)).toBe(40);
    expect(clampBpm(400)).toBe(240);
    expect(clampBpm(NaN)).toBe(90);
  });

  it('beatDuration : 60 / BPM', () => {
    expect(beatDuration(120)).toBe(0.5);
    expect(beatDuration(60)).toBe(1);
  });

  it('scheduleBeats programme seulement les clics des 100 prochaines ms', () => {
    // 600 BPM n'existe pas (borné à 240) : à 240 BPM, un clic toutes les 250 ms.
    const first = scheduleBeats(10, 10.02, 0, 240, 4);
    expect(first.beats).toEqual([{ time: 10.02, index: 0 }]);
    expect(first.next).toBeCloseTo(10.27);
    expect(first.index).toBe(1);
    // 25 ms plus tard : rien de nouveau à programmer.
    expect(scheduleBeats(10.025, first.next, first.index, 240, 4).beats).toEqual([]);
  });

  it('le numéro du temps revient à 0 à chaque mesure (premier temps accentué)', () => {
    const plan = scheduleBeats(0, 0, 0, 120, 3, 2.6); // 6 clics sur 2,6 s
    expect(plan.beats.map((b) => b.index)).toEqual([0, 1, 2, 0, 1, 2]);
  });

  it('tapTempo : moyenne des intervalles, recommence après une pause de 2 s', () => {
    expect(tapTempo([0])).toBeNull();
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0, 500, 5000, 5666])).toBe(90); // la pause coupe : seul le dernier intervalle compte
  });
});
