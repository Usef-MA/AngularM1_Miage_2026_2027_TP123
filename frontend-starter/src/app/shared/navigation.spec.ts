import {
  initialOf, isSearchShortcut, LEGACY_REDIRECTS, MOBILE_TABS, roomByKey, roomOfUrl, ROOMS, shortcutLabel,
} from './navigation';

const key = (k: string, mods: Partial<KeyboardEvent> = {}) =>
  ({ key: k, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...mods }) as KeyboardEvent;

describe('navigation (A1 « Les pièces de la maison »)', () => {
  it('quatre pièces, dans l’ordre du cahier', () => {
    expect(ROOMS.map((r) => r.label)).toEqual(['Accueil', 'Bibliothèque', 'Studio', 'Halqa']);
  });

  it('les sous-pages demandées : Bibliothèque, Studio, Halqa', () => {
    expect(roomByKey('bibliotheque')!.tabs.map((t) => t.label)).toEqual(['Mes pistes', 'Aimées', 'Partagées avec moi', 'Mes prises']);
    expect(roomByKey('studio')!.tabs.map((t) => t.label)).toEqual(['Record', 'Outils', 'Table']);
    expect(roomByKey('halqa')!.tabs.map((t) => t.label)).toEqual(['Tes gens', 'Activité']);
  });

  it('téléphone : quatre pièces puis « Chercher »', () => {
    expect(MOBILE_TABS.map((t) => t.label)).toEqual(['Accueil', 'Biblio', 'Studio', 'Halqa', 'Chercher']);
    expect(MOBILE_TABS.at(-1)!.path).toBe('/recherche');
  });

  it('chaque ancienne page a un nouveau chemin', () => {
    expect(Object.keys(LEGACY_REDIRECTS).sort()).toEqual(['discover', 'friends', 'profile', 'table', 'tools', 'tracks']);
    expect(LEGACY_REDIRECTS['tracks']).toBe('bibliotheque/pistes');
    expect(LEGACY_REDIRECTS['discover']).toBe('recherche');
  });

  it('roomOfUrl : la pièce de l’adresse, sans tenir compte des paramètres', () => {
    expect(roomOfUrl('/bibliotheque/aimees?page=2')?.key).toBe('bibliotheque');
    expect(roomOfUrl('/studio')?.key).toBe('studio');
    expect(roomOfUrl('/recherche?q=fes')).toBeUndefined();
    expect(roomOfUrl('/')).toBeUndefined();
  });

  it('isSearchShortcut : ⌘K ou Ctrl+K, pas K seul ni avec d’autres touches', () => {
    expect(isSearchShortcut(key('k', { metaKey: true }))).toBe(true);
    expect(isSearchShortcut(key('K', { ctrlKey: true }))).toBe(true);
    expect(isSearchShortcut(key('k'))).toBe(false);
    expect(isSearchShortcut(key('k', { metaKey: true, shiftKey: true }))).toBe(false);
    expect(isSearchShortcut(key('j', { metaKey: true }))).toBe(false);
  });

  it('shortcutLabel et initialOf', () => {
    expect(shortcutLabel('MacIntel')).toBe('⌘K');
    expect(shortcutLabel('Win32')).toBe('Ctrl K');
    expect(initialOf(' youssef')).toBe('Y');
    expect(initialOf('')).toBe('?');
    expect(initialOf(undefined)).toBe('?');
  });
});
