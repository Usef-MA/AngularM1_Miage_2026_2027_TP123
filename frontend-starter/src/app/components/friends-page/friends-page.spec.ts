import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { FriendsPageComponent } from './friends-page';
import { PlaybackService } from '../../shared/services/playback.service';

describe('FriendsPageComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:piste');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    const engine = TestBed.inject(AudioEngineService);
    vi.spyOn(engine, 'load').mockImplementation(() => undefined);
    vi.spyOn(engine, 'stop').mockImplementation(() => undefined);
    vi.spyOn(engine, 'waveform').mockResolvedValue([]);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => vi.useRealTimers());

  /** Répond aux trois chargements de la page. */
  function load(lists = { friends: [], incoming: [], outgoing: [] }, feed: unknown[] = [], shared: unknown[] = []) {
    const fixture = TestBed.createComponent(FriendsPageComponent);
    http.expectOne('/api/friends').flush(lists);
    http.expectOne((r) => r.url === '/api/feed').flush(feed);
    http.expectOne((r) => r.url === '/api/tracks/shared').flush({ items: shared, page: 1, limit: 12, total: shared.length, pages: 1 });
    fixture.detectChanges();
    return fixture;
  }

  it('affiche les demandes reçues, les amis et un fil vide accueillant', () => {
    const fixture = load({
      friends: [{ id: 'u2', name: 'Karim', requestId: 'f1' }],
      incoming: [{ id: 'u3', name: 'Sofia', requestId: 'f2' }],
      outgoing: [],
    } as never);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.requests')?.textContent).toContain('Sofia');
    expect(el.textContent).toContain('Karim');
    expect(el.querySelector('.feed .empty')?.textContent).toContain('Ajoute des amis');
  });

  it('recherche après une pause, puis invite', () => {
    vi.useFakeTimers();
    const fixture = load();
    fixture.componentInstance.search.setValue('kar');
    vi.advanceTimersByTime(300);
    http.expectOne((r) => r.url === '/api/users/search' && r.params.get('q') === 'kar').flush([{ id: 'u2', name: 'Karim', status: 'none', requestId: null }]);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.people .person button') as HTMLButtonElement).click();
    const invite = http.expectOne('/api/friends/requests');
    expect(invite.request.body).toEqual({ userId: 'u2' });
    invite.flush({ id: 'f9', status: 'pending' });
    // La page se recharge et relance la recherche.
    http.expectOne('/api/friends').flush({ friends: [], incoming: [], outgoing: [] });
    http.expectOne((r) => r.url === '/api/feed').flush([]);
    http.expectOne((r) => r.url === '/api/tracks/shared').flush({ items: [], page: 1, limit: 12, total: 0, pages: 1 });
    http.expectOne((r) => r.url === '/api/users/search').flush([{ id: 'u2', name: 'Karim', status: 'outgoing', requestId: 'f9' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.people .tag')?.textContent).toContain('Invitation envoyée');
  });

  it('accepter une demande reçue', () => {
    const fixture = load({ friends: [], incoming: [{ id: 'u3', name: 'Sofia', requestId: 'f2' }], outgoing: [] } as never);
    (fixture.nativeElement.querySelector('.requests button') as HTMLButtonElement).click();
    expect(http.expectOne('/api/friends/requests/f2/accept').request.method).toBe('POST');
  });

  it('retirer un ami demande confirmation puis appelle DELETE', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = load({ friends: [{ id: 'u2', name: 'Karim', requestId: 'f1' }], incoming: [], outgoing: [] } as never);
    (fixture.nativeElement.querySelector('button.danger') as HTMLButtonElement).click();
    expect(window.confirm).toHaveBeenCalled();
    expect(http.expectOne('/api/friends/u2').request.method).toBe('DELETE');
  });

  it('décrit chaque type d’activité', () => {
    const fixture = load();
    const page = fixture.componentInstance;
    const base = { at: '', user: { id: 'u2', name: 'Karim' }, track: { id: 't', title: 'Blues' } };
    expect(page.describe({ ...base, type: 'take' })).toContain('a enregistré une prise');
    expect(page.describe({ ...base, type: 'share' })).toContain('a partagé « Blues » avec toi');
    expect(page.describe({ ...base, type: 'track' })).toContain('a publié');
    expect(page.describe({ ...base, type: 'comment', comment: { id: 'c', time: 92, text: 'ok' } })).toContain('à 1:32');
  });

  it('écoute une piste partagée avec moi', () => {
    const fixture = load(undefined, [], [{ id: 't5', title: 'Blues de Karim', ownerName: 'Karim', ownerId: 'u2', createdAt: '' }]);
    (fixture.nativeElement.querySelector('.grid .cover') as HTMLButtonElement).click();
    http.expectOne('/api/tracks/t5/audio').flush(new Blob(['son']));
    fixture.detectChanges();
    expect(TestBed.inject(PlaybackService).current()).toMatchObject({ id: 't5', title: 'Blues de Karim' });
  });
});
