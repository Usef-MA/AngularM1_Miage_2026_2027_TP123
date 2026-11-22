import { TestBed } from '@angular/core/testing';
import { readStoredPreference, resolveTheme, THEME_STORAGE_KEY, ThemeService } from './theme.service';

/** matchMedia simulé : on peut changer le réglage du système pendant le test. */
function fakeMatchMedia(dark: boolean) {
  const listeners: ((event: { matches: boolean }) => void)[] = [];
  const media = {
    matches: dark,
    addEventListener: (_: string, listener: (event: { matches: boolean }) => void) => listeners.push(listener),
    removeEventListener: () => undefined,
  };
  vi.stubGlobal('matchMedia', () => media);
  return (value: boolean) => {
    media.matches = value;
    listeners.forEach((listener) => listener({ matches: value }));
  };
}

describe('ThemeService (apparence Auto / Clair / Sombre)', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });
  afterEach(() => vi.unstubAllGlobals());

  it('préférence « auto » par défaut, sans attribut data-theme', () => {
    fakeMatchMedia(false);
    const theme = TestBed.inject(ThemeService);
    TestBed.tick();
    expect(theme.preference()).toBe('auto');
    expect(document.documentElement.dataset['theme']).toBeUndefined();
  });

  it('en auto, le thème affiché suit le système, en direct', () => {
    const setSystemDark = fakeMatchMedia(false);
    const theme = TestBed.inject(ThemeService);
    expect(theme.resolved()).toBe('light');
    setSystemDark(true);
    expect(theme.resolved()).toBe('dark');
  });

  it('forcer « sombre » pose data-theme et le mémorise', () => {
    fakeMatchMedia(false);
    const theme = TestBed.inject(ThemeService);
    theme.set('dark');
    TestBed.tick();
    expect(theme.resolved()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('revenir en « auto » retire l’attribut', () => {
    fakeMatchMedia(true);
    const theme = TestBed.inject(ThemeService);
    theme.set('light');
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('light');
    theme.set('auto');
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBeUndefined();
    expect(theme.resolved()).toBe('dark');
  });

  it('relit la préférence enregistrée au démarrage', () => {
    fakeMatchMedia(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(TestBed.inject(ThemeService).preference()).toBe('dark');
  });
});

describe('fonctions de thème', () => {
  it('resolveTheme : la préférence forcée gagne sur le système', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
  });

  it('readStoredPreference : valeur inconnue, absente ou stockage bloqué → auto', () => {
    expect(readStoredPreference({ getItem: () => 'violet' })).toBe('auto');
    expect(readStoredPreference({ getItem: () => null })).toBe('auto');
    expect(readStoredPreference(undefined)).toBe('auto');
    expect(
      readStoredPreference({
        getItem: () => {
          throw new Error('bloqué');
        },
      }),
    ).toBe('auto');
    expect(readStoredPreference({ getItem: () => 'light' })).toBe('light');
  });
});
