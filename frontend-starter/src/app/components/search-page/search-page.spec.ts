import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../shared/services/auth.service';
import { SEARCH_DEBOUNCE_MS, SearchPageComponent } from './search-page';

const pub = (id: string, title: string, ownerName = 'Sanaa', createdAt = '2026-11-20T10:00:00Z') => ({
  id, title, ownerId: 'o', ownerName, isPublic: true, createdAt, originalName: `${id}.wav`, mimeType: 'audio/wav', size: 1,
});
const page = (items: unknown[], p = 1, pages = 1, total = items.length) => ({ items, page: p, limit: 12, total, pages });
const settle = () => new Promise((r) => setTimeout(r));

describe('SearchPageComponent (recherche unique)', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: 'recherche', component: SearchPageComponent }])],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).currentUser.set({ id: 'me', name: 'Youssef', email: '', createdAt: '' });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => vi.useRealTimers());

  /** Ouvre la page ; ma bibliothèque (mes pistes + partagées) est relue une fois au démarrage. */
  async function open(url: string, mine: unknown[] = [], shared: unknown[] = []) {
    await harness.navigateByUrl(url);
    http.expectOne('/api/tracks?page=1&limit=20').flush(page(mine));
    http.expectOne('/api/tracks/shared?page=1&limit=20').flush(page(shared));
    await settle();
  }
  const el = () => harness.routeNativeElement!;
  const texts = (selector: string) => [...el().querySelectorAll(selector)].map((n) => n.textContent!.trim());

  it('champ vide : « Récemment ajouté », toutes les pistes publiques des plus récentes aux plus anciennes (exigence du TP)', async () => {
    await open('/recherche');
    const req = http.expectOne((r) => r.url === '/api/tracks/public');
    expect(req.request.params.get('q')).toBeNull();
    expect(req.request.params.get('page')).toBe('1');
    req.flush(page([pub('a', 'Nuit à Fès'), pub('b', 'Taliouine')], 1, 2, 14));
    harness.detectChanges();
    expect(el().querySelector('#recent-title')!.textContent).toContain('Récemment ajouté');
    expect(el().textContent).toContain('des plus récentes aux plus anciennes');
    expect(el().textContent).toContain('14 pistes publiques');
    expect(texts('.tile-title')).toEqual(['Nuit à Fès', 'Taliouine']);

    el().querySelector<HTMLButtonElement>('.more button')!.click();
    const next = http.expectOne((r) => r.url === '/api/tracks/public' && r.params.get('page') === '2');
    next.flush(page([pub('c', 'Krakeb 140')], 2, 2, 14));
    harness.detectChanges();
    expect(texts('.tile-title')).toEqual(['Nuit à Fès', 'Taliouine', 'Krakeb 140']);
  });

  it('avec ?q= : ma bibliothèque (sans accents, partagées comprises), les pistes publiques et les gens, groupés', async () => {
    await open(
      '/recherche?q=fes',
      [
        { id: 'm1', title: 'Fès la nuit (démo)', createdAt: '2026-11-01', originalName: 'x.mp3', mimeType: '', size: 1, isPublic: false },
        { id: 'm2', title: 'Autre chose', createdAt: '2026-11-02', originalName: 'y.mp3', mimeType: '', size: 1 },
      ],
      [{ ...pub('s1', 'Retour à Fès', 'Karim', '2026-11-03T10:00:00Z'), isPublic: false }],
    );
    http.expectOne((r) => r.url === '/api/tracks/public' && r.params.get('q') === 'fes').flush(page([pub('a', 'Nuit à Fès')]));
    http.expectOne((r) => r.url === '/api/users/search' && r.params.get('q') === 'fes').flush([
      { id: 'u1', name: 'Fesal', status: 'none', requestId: null },
      { id: 'u2', name: 'Sanaa', status: 'friend', requestId: 'f' },
    ]);
    harness.detectChanges();
    expect(texts('h2')).toEqual(['Dans ta bibliothèque', 'Pistes publiques', 'Gens']);
    expect(texts('.tile-title')).toEqual(['Retour à Fès', 'Fès la nuit (démo)', 'Nuit à Fès']);
    expect(texts('.tile-meta').slice(0, 2)).toEqual(['Partagée par Karim · 3 Nov', 'Privée · 1 Nov']);
    expect(texts('.people .rel')).toEqual(['Dans ta halqa']);
    expect((el().querySelector('#page-search') as HTMLInputElement).value).toBe('fes');
  });

  it('une de mes pistes publiques n’est pas répétée dans « Pistes publiques »', async () => {
    await open('/recherche?q=taliouine', [{ ...pub('m1', 'Ma voix sur Taliouine'), ownerId: 'me' }]);
    http.expectOne((r) => r.url === '/api/tracks/public').flush(page([{ ...pub('m1', 'Ma voix sur Taliouine'), ownerId: 'me' }, pub('b', 'Taliouine')]));
    http.expectOne((r) => r.url === '/api/users/search').flush([]);
    harness.detectChanges();
    expect(texts('.tile-title')).toEqual(['Ma voix sur Taliouine', 'Taliouine']);
    expect(el().querySelector('#public-title')!.parentElement!.querySelector('.num')!.textContent!.trim()).toBe('1');
  });

  it('inviter quelqu’un depuis les résultats', async () => {
    await open('/recherche?q=fesal');
    http.expectOne((r) => r.url === '/api/tracks/public').flush(page([]));
    http.expectOne((r) => r.url === '/api/users/search').flush([{ id: 'u1', name: 'Fesal', status: 'none', requestId: null }]);
    harness.detectChanges();
    el().querySelector<HTMLButtonElement>('.people button')!.click();
    const invite = http.expectOne('/api/friends/requests');
    expect(invite.request.body).toEqual({ userId: 'u1' });
    invite.flush({ id: 'r1', status: 'pending' });
    harness.detectChanges();
    expect(texts('.people .rel')).toEqual(['Invitation envoyée']);
  });

  it('taper met le texte dans l’adresse après une pause', async () => {
    await open('/recherche');
    http.expectOne((r) => r.url === '/api/tracks/public').flush(page([]));
    vi.useFakeTimers();
    const input = el().querySelector<HTMLInputElement>('#page-search')!;
    input.value = 'krakeb';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    vi.useRealTimers();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/recherche?q=krakeb');
    http.expectOne((r) => r.url === '/api/tracks/public' && r.params.get('q') === 'krakeb').flush(page([]));
    http.expectOne((r) => r.url === '/api/users/search').flush([]);
    harness.detectChanges();
    expect(el().textContent).toContain('Aucun résultat pour « krakeb »');
  });

  it('une lettre seulement : pas de recherche de gens, avec une indication', async () => {
    await open('/recherche?q=k');
    http.expectOne((r) => r.url === '/api/tracks/public').flush(page([pub('a', 'Krakeb 140')]));
    http.expectNone((r) => r.url === '/api/users/search');
    harness.detectChanges();
    expect(el().querySelector('.hint')!.textContent).toContain('au moins 2 lettres');
  });
});
