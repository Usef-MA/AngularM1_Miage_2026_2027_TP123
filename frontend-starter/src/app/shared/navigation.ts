/*
 * Architecture de l'information (cahier v3, choix A1 « Les pièces de la
 * maison ») : Dar Sout veut dire « la maison du son ». L'app a quatre pièces
 * (Accueil, Bibliothèque, Studio, Halqa), la recherche toujours en haut et le
 * profil sur l'avatar. Ces données pures servent à la barre latérale, à la
 * barre d'onglets du téléphone, aux onglets de chaque pièce et aux routes.
 */

export type RoomKey = 'accueil' | 'bibliotheque' | 'studio' | 'halqa';
export type IconKey = RoomKey | 'recherche';

/** Une sous-page d'une pièce (onglet). `path` est relatif à la pièce. */
export interface RoomTab {
  path: string;
  label: string;
}

export interface Room {
  key: RoomKey;
  label: string;
  /** Libellé court pour la barre d'onglets du téléphone. */
  short: string;
  /** Sous-pages montrées sous la pièce dans la barre latérale (comme dans le cahier). */
  showTabsInSidebar: boolean;
  tabs: RoomTab[];
}

export const ROOMS: readonly Room[] = [
  { key: 'accueil', label: 'Accueil', short: 'Accueil', showTabsInSidebar: false, tabs: [] },
  {
    key: 'bibliotheque',
    label: 'Bibliothèque',
    short: 'Biblio',
    showTabsInSidebar: true,
    tabs: [
      { path: 'pistes', label: 'Mes pistes' },
      { path: 'aimees', label: 'Aimées' },
      { path: 'partagees', label: 'Partagées avec moi' },
      { path: 'prises', label: 'Mes prises' },
    ],
  },
  {
    key: 'studio',
    label: 'Studio',
    short: 'Studio',
    showTabsInSidebar: true,
    tabs: [
      { path: 'record', label: 'Record' },
      { path: 'outils', label: 'Outils' },
      { path: 'table', label: 'Table' },
    ],
  },
  {
    key: 'halqa',
    label: 'Halqa',
    short: 'Halqa',
    showTabsInSidebar: false,
    tabs: [
      { path: 'gens', label: 'Tes gens' },
      { path: 'activite', label: 'Activité' },
    ],
  },
];

/** Barre d'onglets du téléphone : les quatre pièces, puis la recherche. */
export const MOBILE_TABS: readonly { path: string; label: string; icon: IconKey }[] = [
  ...ROOMS.map((room) => ({ path: `/${room.key}`, label: room.short, icon: room.key as IconKey })),
  { path: '/recherche', label: 'Chercher', icon: 'recherche' },
];

/**
 * Anciens chemins (une page par exigence du TP) → nouveaux chemins. Les
 * favoris et les liens déjà partagés continuent de marcher.
 */
export const LEGACY_REDIRECTS: Readonly<Record<string, string>> = {
  tracks: 'bibliotheque/pistes',
  discover: 'recherche',
  friends: 'halqa/gens',
  tools: 'studio/outils',
  table: 'studio/table',
  profile: 'profil',
};

export function roomByKey(key: string): Room | undefined {
  return ROOMS.find((room) => room.key === key);
}

/** Pièce de l'adresse courante (« /bibliotheque/aimees?x » → bibliothèque), ou undefined. */
export function roomOfUrl(url: string): Room | undefined {
  const first = url.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? '';
  return roomByKey(first);
}

/** ⌘K sur Mac, Ctrl+K ailleurs : ouvre la recherche. */
export function isSearchShortcut(event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>): boolean {
  return event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
}

/** Libellé du raccourci affiché dans la barre de recherche. */
export function shortcutLabel(platform: string): string {
  return /mac|iphone|ipad/i.test(platform) ? '⌘K' : 'Ctrl K';
}

/** Initiale affichée dans l'avatar (« youssef » → « Y », vide → « ? »). */
export function initialOf(name: string | null | undefined): string {
  const first = (name ?? '').trim().charAt(0);
  return first ? first.toLocaleUpperCase('fr') : '?';
}
