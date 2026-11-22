import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router, Route } from '@angular/router';
import { routes } from './routes';
import { authGuard } from './shared/guards/auth.guard';
import { AuthService } from './shared/services/auth.service';
import { ROOMS } from './shared/navigation';

/** Toutes les routes, à plat, avec leur chemin complet. */
function flatten(list: Route[], prefix = ''): { path: string; route: Route; guarded: boolean }[] {
  return list.flatMap((route) => {
    const path = [prefix, route.path].filter(Boolean).join('/');
    const here = { path, route, guarded: !!route.canActivateChild?.includes(authGuard) };
    return [here, ...flatten(route.children ?? [], path).map((child) => ({ ...child, guarded: child.guarded || here.guarded }))];
  });
}

describe('routes (A1 « Les pièces de la maison »)', () => {
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()] });
    router = TestBed.inject(Router);
    TestBed.inject(AuthService).token.set('jwt');
  });

  const go = async (url: string) => {
    await router.navigateByUrl(url);
    return router.url;
  };

  it('chaque pièce et chaque sous-page du menu a une route protégée', () => {
    const all = flatten(routes);
    const expected = ROOMS.flatMap((room) => [room.key, ...room.tabs.map((tab) => `${room.key}/${tab.path}`)]).concat(['recherche', 'profil']);
    for (const path of expected) {
      const found = all.find((r) => r.path === path);
      expect(found, path).toBeDefined();
      expect(found!.guarded, `${path} protégée`).toBe(true);
    }
  });

  it('l’adresse vide et une adresse inconnue mènent à l’Accueil', async () => {
    expect(await go('/')).toBe('/accueil');
    expect(await go('/nimporte-quoi')).toBe('/accueil');
  });

  it('une pièce ouvre sa première sous-page', async () => {
    expect(await go('/bibliotheque')).toBe('/bibliotheque/pistes');
    expect(await go('/studio')).toBe('/studio/record');
    expect(await go('/halqa')).toBe('/halqa/gens');
  });

  it('les anciens chemins redirigent vers les nouveaux', async () => {
    expect(await go('/tracks')).toBe('/bibliotheque/pistes');
    expect(await go('/discover')).toBe('/recherche');
    expect(await go('/friends')).toBe('/halqa/gens');
    expect(await go('/tools')).toBe('/studio/outils');
    expect(await go('/table')).toBe('/studio/table');
    expect(await go('/profile')).toBe('/profil');
  });

  it('sans connexion, toute pièce renvoie vers /login', async () => {
    TestBed.inject(AuthService).token.set(null);
    expect(await go('/bibliotheque/aimees')).toBe('/login');
    expect(await go('/halqa')).toBe('/login');
  });
});
