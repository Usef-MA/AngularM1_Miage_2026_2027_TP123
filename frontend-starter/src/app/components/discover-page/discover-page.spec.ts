import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { AuthService } from '../../shared/services/auth.service';
import { PublicTrack } from '../../shared/models/track.model';
import { DiscoverPageComponent, SEARCH_DEBOUNCE_MS } from './discover-page';
import { PlaybackService } from '../../shared/services/playback.service';

/** Fabrique une piste publique de test. */
function publicTrack(id: string, title: string, ownerId = 'u2', ownerName = 'Jimi'): PublicTrack {
  return {
    id,
    title,
    originalName: `${id}.mp3`,
    mimeType: 'audio/mpeg',
    size: 1024,
    createdAt: '2026-11-18T12:00:00.000Z',
    ownerId,
    ownerName,
    isPublic: true,
  };
}

const page = (items: PublicTrack[], n = 1, pages = 1, total = items.length) => ({
  items,
  page: n,
  limit: 12,
  total,
  pages,
});

describe('DiscoverPageComponent', () => {
  let http: HttpTestingController;
  let engine: AudioEngineService;

  /** La requête GET /api/tracks/public en attente. */
  const pending = (): TestRequest => http.expectOne((r) => r.url === '/api/tracks/public');

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:piste');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    engine = TestBed.inject(AudioEngineService);
    vi.spyOn(engine, 'load').mockImplementation(() => undefined);
    vi.spyOn(engine, 'stop').mockImplementation(() => undefined);
    vi.spyOn(engine, 'toggle').mockImplementation(() => undefined);
    vi.spyOn(engine, 'waveform').mockResolvedValue([]);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    http.match((r) => r.url.endsWith('/comments')).forEach((r) => r.flush([])); // commentaires (Mission 9)
    http.verify();
  });

  it('affiche les pistes récemment ajoutées sous forme de pochettes', () => {
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    const request = pending();
    expect(request.request.params.has('q')).toBe(false);
    request.flush(page([publicTrack('a', 'Blues en La'), publicTrack('b', 'Funk en Mi')]));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h2')?.textContent).toContain('Récemment ajoutées');
    expect(el.querySelectorAll('.tile').length).toBe(2);
    expect(el.querySelector('.tile-meta')?.textContent).toContain('Jimi');
    // Chaque pochette est un carreau zellige dessiné à partir de l'identifiant.
    expect(el.querySelector('.cover app-cover canvas')).not.toBeNull();
  });

  it('salue en darija ou en amazigh avec le prénom', () => {
    TestBed.inject(AuthService).currentUser.set({ id: 'me', name: 'Youssef B', email: 'y@x.fr', createdAt: '' });
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    pending().flush(page([]));
    fixture.detectChanges();
    const h1 = fixture.nativeElement.querySelector('h1').textContent;
    expect(h1).toContain(fixture.componentInstance.greeting.latin);
    expect(h1).toContain(', Youssef');
    expect(fixture.nativeElement.querySelector('.script').getAttribute('lang')).toBe(fixture.componentInstance.greeting.lang);
  });

  it('seule la pochette de la piste en cours est « vivante », et chaque pochette a le reflet', () => {
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    const component = fixture.componentInstance;
    pending().flush(page([publicTrack('a', 'A'), publicTrack('b', 'B')]));
    component.play(component.tracks()[1]);
    http.expectOne('/api/tracks/b/audio').flush(new Blob(['son']));
    fixture.detectChanges();

    const covers = fixture.debugElement.queryAll((d) => d.name === 'app-cover' && !!d.parent?.classes['cover']);
    expect(covers.map((c) => c.componentInstance.live())).toEqual([false, true]);
    expect(fixture.nativeElement.querySelectorAll('.cover.shine').length).toBe(2);
  });

  it('affiche « Vous » sur mes propres pistes', () => {
    TestBed.inject(AuthService).currentUser.set({ id: 'me', name: 'Youssef', email: 'y@x.fr', createdAt: '' });
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    pending().flush(page([publicTrack('a', 'Ma piste', 'me', 'Youssef')]));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.tile-meta').textContent).toContain('Vous');
  });

  it('recherche après une pause de frappe, une seule requête pour plusieurs touches', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    const component = fixture.componentInstance;
    pending().flush(page([publicTrack('a', 'Blues en La')]));

    component.search.setValue('b');
    component.search.setValue('bl');
    component.search.setValue('blues ');
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
    http.expectNone((r) => r.url === '/api/tracks/public');

    vi.advanceTimersByTime(1);
    const request = pending();
    expect(request.request.params.get('q')).toBe('blues');
    expect(request.request.params.get('page')).toBe('1');
    request.flush(page([], 1, 1, 0));
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h2')?.textContent).toContain('Résultats pour « blues »');
    expect(el.querySelector('.empty-title')?.textContent).toContain('Aucun résultat');
  });

  it('« Afficher plus » ajoute la page suivante à la suite', () => {
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    const component = fixture.componentInstance;
    pending().flush(page([publicTrack('a', 'A')], 1, 2, 2));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.more button') as HTMLButtonElement).click();
    const request = pending();
    expect(request.request.params.get('page')).toBe('2');
    request.flush(page([publicTrack('b', 'B')], 2, 2, 2));
    fixture.detectChanges();

    expect(component.tracks().map((t) => t.id)).toEqual(['a', 'b']);
    expect(fixture.nativeElement.querySelector('.more')).toBeNull();
  });

  it('une nouvelle recherche annule la réponse précédente encore en attente', () => {
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    const component = fixture.componentInstance;
    const first = pending();

    component.fetch('funk', 1);
    expect(first.cancelled).toBe(true);
    pending().flush(page([publicTrack('f', 'Funk')]));
    expect(component.tracks().map((t) => t.title)).toEqual(['Funk']);
  });

  it('cliquer sur une pochette lit la piste publique', () => {
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    pending().flush(page([publicTrack('a', 'Blues en La')]));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.cover') as HTMLButtonElement).click();
    http.expectOne('/api/tracks/a/audio').flush(new Blob(['son']));
    fixture.detectChanges();

    // La page demande la lecture au service partagé (le lecteur est dans le cadre de l'appli).
    expect(TestBed.inject(PlaybackService).audioUrl()).toBe('blob:piste');
    expect(fixture.nativeElement.querySelector('.tile.playing')).not.toBeNull();
  });

  it('une piste repassée en privé entre-temps affiche un message clair', () => {
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    const component = fixture.componentInstance;
    pending().flush(page([publicTrack('a', 'Blues en La')]));

    component.play(component.tracks()[0]);
    http
      .expectOne('/api/tracks/a/audio')
      .flush(new Blob(), { status: 404, statusText: 'Not Found' });

    expect(TestBed.inject(PlaybackService).error()).toBe("« Blues en La » n'est plus disponible.");
  });

  it('affiche les crédits des musiques libres (auteur, licence, source)', () => {
    const fixture = TestBed.createComponent(DiscoverPageComponent);
    pending().flush(page([]));
    fixture.detectChanges();
    const credits: HTMLElement = fixture.nativeElement.querySelector('.credits');
    expect(credits.textContent).toContain('Kevin MacLeod');
    expect(credits.textContent).toContain('CC BY 4.0');
    expect(credits.textContent).toContain('Aïta');
    expect(credits.querySelector('a[href="https://creativecommons.org/licenses/by/4.0/"]')).not.toBeNull();
  });
});
