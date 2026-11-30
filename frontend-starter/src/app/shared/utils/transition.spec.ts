import { morphFrom, prefersReducedMotion, SESSION_ART } from './transition';

describe('transition (pochette qui vole vers la session studio)', () => {
  it('un seul élément porte le nom de transition à la fois', () => {
    const a = document.createElement('span');
    const b = document.createElement('span');
    morphFrom(a);
    expect(a.style.getPropertyValue('view-transition-name')).toBe(SESSION_ART);
    morphFrom(b);
    expect(a.style.getPropertyValue('view-transition-name')).toBe('');
    expect(b.style.getPropertyValue('view-transition-name')).toBe(SESSION_ART);
  });

  it('respecte « réduire les animations »', () => {
    const win = (reduce: boolean) => ({ matchMedia: () => ({ matches: reduce }) }) as unknown as Window;
    expect(prefersReducedMotion(win(true))).toBe(true);
    expect(prefersReducedMotion(win(false))).toBe(false);
  });
});
