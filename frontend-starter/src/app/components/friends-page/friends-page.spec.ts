import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { FriendsPageComponent } from './friends-page';

describe('FriendsPageComponent (Halqa > Tes gens)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:piste');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    const engine = TestBed.inject(AudioEngineService);
    vi.spyOn(engine, 'load').mockImplementation(() => undefined);
    vi.spyOn(engine, 'stop').mockImplementation(() => undefined);
    vi.spyOn(engine, 'waveform').mockResolvedValue([]);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => vi.useRealTimers());

  /** Répond au chargement de la halqa. */
  function load(lists = { friends: [], incoming: [], outgoing: [] }) {
    const fixture = TestBed.createComponent(FriendsPageComponent);
    http.expectOne('/api/friends').flush(lists);
    fixture.detectChanges();
    return fixture;
  }

  it('affiche les demandes reçues et la halqa, sans le fil ni les pistes partagées (déplacés)', () => {
    const fixture = load({
      friends: [{ id: 'u2', name: 'Karim', requestId: 'f1' }],
      incoming: [{ id: 'u3', name: 'Sofia', requestId: 'f2' }],
      outgoing: [],
    } as never);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.requests')?.textContent).toContain('Sofia');
    expect(el.textContent).toContain('Karim');
    expect(el.querySelector('h1')?.textContent).toContain('Tes gens');
    expect(el.querySelector('.feed')).toBeNull();
    expect(el.textContent).not.toContain('Partagées avec moi');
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

  it('explique la halqa : toi au centre, tes gens autour, et ce que chacun t\'a partagé', () => {
    const fixture = load({
      friends: [
        { id: 'u2', name: 'Karim', requestId: 'f1' },
        { id: 'u4', name: 'Sanaa', requestId: 'f3' },
      ],
      incoming: [],
      outgoing: [],
    } as never);
    http.expectOne((r) => r.url === '/api/tracks/shared').flush({ items: [{ ownerId: 'u2' }, { ownerId: 'u2' }], total: 2, page: 1, limit: 100 });
    http.expectOne((r) => r.url === '/api/feed').flush([]);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('.hero')?.textContent).toContain('Ton cercle de musiciens');
    const seats = Array.from(el.querySelectorAll('.ring .seat small')).map((s) => s.textContent?.trim());
    expect(seats).toEqual(['Toi', 'Karim', 'Sanaa', 'Inviter']);
    const stats = Array.from(el.querySelectorAll('.person.friend .stats')).map((s) => s.textContent?.trim());
    expect(stats).toEqual(['2 pistes partagées avec toi', 'Rien partagé avec toi pour l’instant']);
  });
});
