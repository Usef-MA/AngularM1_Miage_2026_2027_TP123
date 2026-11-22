import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { HomePageComponent } from './home-page';

const track = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  id, title, ownerId: 'o', ownerName: 'Sanaa', isPublic: true, createdAt: '2026-11-20T10:00:00Z', originalName: '', mimeType: '', size: 1, ...extra,
});
const page = (items: unknown[]) => ({ items, page: 1, limit: 20, total: items.length, pages: 1 });
const settle = () => new Promise((r) => setTimeout(r));

describe('HomePageComponent (Accueil H1 « Reprendre et découvrir »)', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).currentUser.set({ id: 'me', name: 'youssef bouroudane', email: '', createdAt: '' });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  async function load(recent: unknown[] = [], feed: unknown[] = [], mine: unknown[] = [], shared: unknown[] = []) {
    const fixture = TestBed.createComponent(HomePageComponent);
    http.expectOne('/api/tracks/public?page=1&limit=20').flush(page(recent));
    http.expectOne('/api/feed?limit=3').flush(feed);
    http.expectOne('/api/tracks?page=1&limit=20').flush(page(mine));
    http.expectOne('/api/tracks/shared?page=1&limit=20').flush(page(shared));
    await settle();
    fixture.detectChanges();
    return fixture;
  }
  const texts = (el: HTMLElement, selector: string) => [...el.querySelectorAll(selector)].map((n) => n.textContent!.trim());

  it('salutation avec le prénom, titre « Accueil », et les trois blocs dans l’ordre du cahier', async () => {
    const fixture = await load();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.hi')!.textContent).toContain(', youssef'); // prénom seul, tel qu'il est écrit dans le compte
    expect(el.querySelector('h1')!.textContent).toBe('Accueil');
    expect(texts(el, 'h2')).toEqual(['Récemment ajouté', 'De ta halqa', 'Instrus pour poser ta voix']);
    expect(el.querySelector('details.credits')).not.toBeNull();
  });

  it('« Récemment ajouté » : pistes publiques en rangée, et « Tout voir » ouvre la Recherche (champ vide)', async () => {
    const fixture = await load([track('a', 'Krakeb 140', { ownerName: 'Karim' }), track('b', 'Ma voix', { ownerId: 'me' })]);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-track-grid .grid')!.classList).toContain('row');
    expect(texts(el, '.tile-title')).toEqual(['Krakeb 140', 'Ma voix']);
    expect(texts(el, '.tile-meta')).toEqual(['Karim', 'Toi']);
    const all = [...el.querySelectorAll<HTMLAnchorElement>('.row-head a')].find((a) => a.textContent!.includes('Tout voir'))!;
    expect(all.getAttribute('href')).toBe('/recherche');
  });

  it('« De ta halqa » : trois activités, lien vers Halqa > Activité', async () => {
    const fixture = await load([], [{ type: 'share', at: '2026-11-22T10:00:00Z', user: { id: 'u', name: 'Sanaa' }, track: { id: 't', title: 'Nuit à Fès' } }]);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-feed-list')!.textContent).toContain('Sanaa a partagé « Nuit à Fès » avec toi');
    expect([...el.querySelectorAll('.row-head a')].some((a) => a.getAttribute('href') === '/halqa/activite')).toBe(true);
  });

  it('« Instrus » : sans les prises, tempo d’abord ; le micro lance l’instru et ouvre l’enregistrement', async () => {
    const record = vi.spyOn(TestBed.inject(PlaybackService), 'record').mockImplementation(() => undefined);
    const fixture = await load(
      [track('a', 'Taliouine', { bpm: 82 })],
      [],
      [track('p', 'Ma prise', { ownerId: 'me', basedOn: 'a' })],
      [track('s', 'Nuit à Fès', { bpm: 96, isPublic: false, createdAt: '2026-11-22T10:00:00Z' })],
    );
    const el: HTMLElement = fixture.nativeElement;
    expect(texts(el, '.instrus strong')).toEqual(['Nuit à Fès', 'Taliouine']);
    el.querySelector<HTMLButtonElement>('.instrus .mic')!.click();
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ id: 's', title: 'Nuit à Fès', bpm: 96 }));
  });

  it('carte « Reprendre » : la dernière piste et sa position ; le bouton reprend la lecture', async () => {
    localStorage.setItem('darsout-resume:me', JSON.stringify({ id: 't1', title: 'Taliouine', bpm: 82, position: 102, duration: 180, at: '' }));
    const playback = TestBed.inject(PlaybackService);
    const resume = vi.spyOn(playback, 'resume').mockImplementation(() => undefined);
    const fixture = await load();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.resume strong')!.textContent).toContain('Taliouine');
    expect(el.querySelector('.resume-text span')!.textContent).toContain('Arrêté à 1:42 · 82 BPM');
    el.querySelector<HTMLButtonElement>('.resume-play')!.click();
    expect(resume).toHaveBeenCalledWith(expect.objectContaining({ id: 't1', position: 102 }));
  });

  it('rien écouté : pas de carte « Reprendre »', async () => {
    const fixture = await load();
    expect(fixture.nativeElement.querySelector('.resume')).toBeNull();
  });
});
