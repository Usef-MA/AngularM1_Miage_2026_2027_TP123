import { mulberry32 } from './cover-tiles';

/*
 * Le ciel de la médina en haut de l'Accueil : il suit l'heure réelle.
 * Aube rose, journée ocre, coucher violet-safran, nuit étoilée avec la lune.
 * Fonctions pures (testées) ; le composant MedinaSky ne fait que dessiner.
 */

export type SkyPhase = 'aube' | 'jour' | 'coucher' | 'nuit';

export interface Sky {
  phase: SkyPhase;
  /** Dégradé du ciel, du haut vers l'horizon. */
  top: string;
  middle: string;
  horizon: string;
  /** Couleur de la silhouette de la ville. */
  city: string;
  /** Texte clair (sur ciel sombre) ou foncé (ciel de jour). */
  ink: 'light' | 'dark';
  /** Astre : soleil ou lune, position en % (x depuis la gauche, y depuis le haut). */
  body: { kind: 'soleil' | 'lune'; x: number; y: number };
}

/** Le ciel pour une heure de 0 à 23 (les minutes ne comptent pas). */
export function skyFor(hour: number): Sky {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 8) {
    return { phase: 'aube', top: '#5E6BA8', middle: '#C98AA6', horizon: '#F5B48A', city: '#3B2A35', ink: 'light', body: { kind: 'soleil', x: 18, y: 72 } };
  }
  if (h >= 8 && h < 17) {
    // Le soleil traverse le ciel de gauche à droite pendant la journée.
    const t = (h - 8) / 9;
    return {
      phase: 'jour', top: '#7DB7E0', middle: '#BFD9E6', horizon: '#F3E3C8', city: '#B8653F', ink: 'dark',
      body: { kind: 'soleil', x: Math.round(15 + 70 * t), y: Math.round(40 - 25 * Math.sin(Math.PI * t)) },
    };
  }
  if (h >= 17 && h < 20) {
    return { phase: 'coucher', top: '#3D2C5E', middle: '#C2546E', horizon: '#F0A04B', city: '#2A1A22', ink: 'light', body: { kind: 'soleil', x: 78, y: 70 } };
  }
  return { phase: 'nuit', top: '#0E1630', middle: '#1E2148', horizon: '#3A2D52', city: '#0B0A14', ink: 'light', body: { kind: 'lune', x: 58, y: 26 } };
}

/** « Ce matin », « Cet après-midi », « Ce soir », « Cette nuit ». */
export function momentWord(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 12) return 'Ce matin';
  if (h >= 12 && h < 18) return 'Cet après-midi';
  if (h >= 18 && h < 23) return 'Ce soir';
  return 'Cette nuit';
}

/** Étoiles toujours au même endroit (même graine) : x, y en %, taille en px, délai du scintillement. */
export function starField(count: number, seed = 1001): { x: number; y: number; size: number; delay: number }[] {
  const r = mulberry32(seed);
  return Array.from({ length: count }, () => ({
    x: Math.round(r() * 1000) / 10,
    y: Math.round(r() * 600) / 10, // dans les 60 % du haut, au-dessus des toits
    size: r() < 0.15 ? 3 : r() < 0.5 ? 2 : 1.5,
    delay: Math.round(r() * 40) / 10,
  }));
}

/** Heure à afficher : `?heure=6` dans l'adresse permet de montrer les quatre ciels en démo. */
export function skyHour(search: string, now: Date): number {
  const value = new URLSearchParams(search).get('heure');
  const n = value === null || value.trim() === '' ? NaN : Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : now.getHours();
}

/** Retombée de la pulsation à chaque image : monte d'un coup, redescend doucement. */
export const PULSE_FALL = 0.035;

/**
 * Le ciel vit avec la musique : l'astre pulse avec le volume (moyenne G/D des
 * vu-mètres). Monte tout de suite sur un coup, redescend lentement.
 */
export function skyPulse(previous: number, left: number, right: number, fall = PULSE_FALL): number {
  const level = Math.min(1, Math.max(0, (left + right) / 2));
  return Math.max(level, previous - fall, 0);
}

/** Clé de session : l'ouverture « la ville s'allume » ne se joue qu'une fois par visite. */
export const INTRO_KEY = 'darsout-intro-vue';

/** Vrai la première fois de la session (et le note) ; faux si déjà vue ou si le stockage est bloqué. */
export function takeIntro(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined): boolean {
  try {
    if (!storage || storage.getItem(INTRO_KEY)) return false;
    storage.setItem(INTRO_KEY, '1');
    return true;
  } catch {
    return false;
  }
}
