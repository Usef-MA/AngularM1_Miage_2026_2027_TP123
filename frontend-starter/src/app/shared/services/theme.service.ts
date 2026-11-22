import { computed, effect, Injectable, signal } from '@angular/core';

/** Ce que l'utilisateur a choisi dans Profil > Apparence. */
export type ThemePreference = 'auto' | 'light' | 'dark';
/** Le thème réellement affiché. */
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'darsout-theme';
const PREFERENCES: readonly ThemePreference[] = ['auto', 'light', 'dark'];

/** Lit la préférence enregistrée ; toute valeur inconnue (ou un stockage bloqué) donne « auto ». */
export function readStoredPreference(storage: Pick<Storage, 'getItem'> | undefined): ThemePreference {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY);
    return PREFERENCES.includes(value as ThemePreference) ? (value as ThemePreference) : 'auto';
  } catch {
    return 'auto';
  }
}

/** Thème affiché : la préférence forcée, sinon celui du système. */
export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference !== 'auto') return preference;
  return systemDark ? 'dark' : 'light';
}

/**
 * Apparence Auto / Clair / Sombre (Dar Sout).
 *
 * En « auto », on retire l'attribut data-theme de <html> : les règles
 * `@media (prefers-color-scheme: dark)` de styles.css prennent le relais et
 * l'application suit le système en direct. En « clair » ou « sombre », on pose
 * l'attribut, qui l'emporte sur le réglage du système.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly systemDark = signal(this.media?.matches ?? false);

  readonly preference = signal<ThemePreference>(readStoredPreference(safeStorage()));
  readonly resolved = computed(() => resolveTheme(this.preference(), this.systemDark()));

  constructor() {
    this.media?.addEventListener?.('change', (event) => this.systemDark.set(event.matches));

    effect(() => {
      const preference = this.preference();
      const root = document.documentElement;
      if (preference === 'auto') delete root.dataset['theme'];
      else root.dataset['theme'] = preference;
      try {
        safeStorage()?.setItem(THEME_STORAGE_KEY, preference);
      } catch {
        // Stockage bloqué (navigation privée) : la préférence vaut pour cette session.
      }
    });
  }

  set(preference: ThemePreference): void {
    this.preference.set(preference);
  }
}

/** localStorage peut lever une exception rien qu'à l'accès (cookies bloqués). */
function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
