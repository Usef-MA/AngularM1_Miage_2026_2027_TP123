import { parseResume, resumeKey, resumeLine, resumePosition, ResumeState, shouldSave } from './resume';

const state = (extra: Partial<ResumeState> = {}): ResumeState => ({
  id: 't1', title: 'Taliouine', bpm: 82, position: 102, duration: 180, at: '2026-11-22T10:00:00Z', ...extra,
});

describe('resume (carte « Reprendre »)', () => {
  it('une clé par compte', () => {
    expect(resumeKey('u1')).toBe('darsout-resume:u1');
  });

  it('parseResume : relit un état valide, rejette le reste', () => {
    expect(parseResume(JSON.stringify(state()))).toEqual(state());
    expect(parseResume(null)).toBeNull();
    expect(parseResume('{pas du json')).toBeNull();
    expect(parseResume(JSON.stringify({ title: 'sans id' }))).toBeNull();
    expect(parseResume(JSON.stringify({ id: 't', title: 'x', position: -4, duration: 'n' }))).toMatchObject({ position: 0, duration: 0, bpm: null });
  });

  it('shouldSave : toutes les 5 secondes, dans les deux sens', () => {
    expect(shouldSave(10, 14.9)).toBe(false);
    expect(shouldSave(10, 15)).toBe(true);
    expect(shouldSave(60, 3)).toBe(true);
  });

  it('resumePosition : repart du début si la piste était presque finie', () => {
    expect(resumePosition(state())).toBe(102);
    expect(resumePosition(state({ position: 178 }))).toBe(0);
    expect(resumePosition(state({ duration: 0 }))).toBe(102);
  });

  it('resumeLine : position et tempo', () => {
    expect(resumeLine(state())).toBe('Arrêté à 1:42 · 82 BPM');
    expect(resumeLine(state({ bpm: null, position: 179 }))).toBe('À reprendre du début');
  });
});
