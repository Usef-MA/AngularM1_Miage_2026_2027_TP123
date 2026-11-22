import { firstName, greetingFor } from './greeting';

describe('greeting (salutation en darija ou en amazigh)', () => {
  it.each([
    [0, 'Sbah lkhir'],
    [5, 'Sbah lkhir'],
    [11, 'Sbah lkhir'],
    [12, 'Azul'],
    [17, 'Azul'],
    [18, 'Msa lkhir'],
    [23, 'Msa lkhir'],
  ])('à %ih : « %s »', (hour, expected) => {
    expect(greetingFor(hour).latin).toBe(expected);
  });

  it('écriture d’origine : arabe le matin et le soir, tifinagh l’après-midi', () => {
    expect(greetingFor(9)).toMatchObject({ script: 'صباح الخير', lang: 'ar', dir: 'rtl' });
    expect(greetingFor(14)).toMatchObject({ script: 'ⴰⵣⵓⵍ', lang: 'zgh', dir: 'ltr' });
    expect(greetingFor(20)).toMatchObject({ script: 'مساء الخير', lang: 'ar', dir: 'rtl' });
  });

  it('firstName garde le premier mot du nom', () => {
    expect(firstName('  Youssef Ben Ali ')).toBe('Youssef');
    expect(firstName('Demo')).toBe('Demo');
    expect(firstName(undefined)).toBe('');
    expect(firstName('')).toBe('');
  });
});
