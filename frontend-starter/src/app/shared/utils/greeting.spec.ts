import { firstName, greetingFor } from './greeting';

describe('greeting (salutation en darija)', () => {
  it.each([
    [5, "Sbah l'khir"],
    [11, "Sbah l'khir"],
    [12, 'Salam'],
    [17, 'Salam'],
    [18, "Msa l'khir"],
    [22, "Msa l'khir"],
    [23, 'Tsbah 3la khir'],
    [0, 'Tsbah 3la khir'],
    [4, 'Tsbah 3la khir'],
  ])('à %ih : « %s »', (hour, expected) => {
    expect(greetingFor(hour).darija).toBe(expected);
  });

  it("donne aussi l'écriture arabe", () => {
    expect(greetingFor(9).arabic).toBe('صباح الخير');
    expect(greetingFor(20).arabic).toBe('مساء الخير');
  });

  it('firstName garde le premier mot du nom', () => {
    expect(firstName('  Youssef Ben Ali ')).toBe('Youssef');
    expect(firstName('Demo')).toBe('Demo');
    expect(firstName(undefined)).toBe('');
    expect(firstName('')).toBe('');
  });
});
