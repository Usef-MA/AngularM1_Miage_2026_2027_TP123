import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { TracksPageComponent } from './tracks-page';
import { PlaybackService } from '../../shared/services/playback.service';

describe('TracksPageComponent — lecture', () => {
  const track = {
    id: 't1',
    title: 'Blues en La',
    originalName: 'blues.mp3',
    mimeType: 'audio/mpeg',
    size: 1024,
    createdAt: '2026-10-23T12:00:00.000Z',
  };
  let http: HttpTestingController;
  let engine: AudioEngineService;

  beforeEach(() => {
    // jsdom ne sait pas créer d'URL de Blob : on en fournit une fausse.
    URL.createObjectURL = vi.fn(() => 'blob:piste-t1');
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

  it('recliquer sur la piste en cours la met en pause sans la retélécharger', () => {
    const fixture = TestBed.createComponent(TracksPageComponent);
    const page = fixture.componentInstance;
    http.expectOne((r) => r.url === '/api/tracks').flush({ items: [track], page: 1, limit: 5, total: 1, pages: 1 });

    page.play(track);
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(['son']));
    fixture.detectChanges();
    expect(TestBed.inject(PlaybackService).audioUrl()).toBe('blob:piste-t1');

    page.play(track);

    http.expectNone('/api/tracks/t1/audio');
    expect(engine.toggle).toHaveBeenCalledTimes(1);
    http.match((r) => r.url.endsWith('/comments')).forEach((r) => r.flush([])); // commentaires (Mission 9)
    http.verify();
  });

  // Mini-projet Mission 5 : interrupteur public / privé.
  it("l'interrupteur rend la piste publique puis met à jour la ligne", () => {
    const fixture = TestBed.createComponent(TracksPageComponent);
    const page = fixture.componentInstance;
    http.expectOne((r) => r.url === '/api/tracks').flush({
      items: [{ ...track, isPublic: false }],
      page: 1,
      limit: 5,
      total: 1,
      pages: 1,
    });
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('button.visibility') as HTMLButtonElement;
    expect(button.getAttribute('aria-checked')).toBe('false');
    button.click();

    const request = http.expectOne('/api/tracks/t1/visibility');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ isPublic: true });
    // Pendant la requête, un second clic est ignoré.
    page.toggleVisibility(page.tracks()[0]);
    http.expectNone('/api/tracks/t1/visibility');

    request.flush({ ...track, isPublic: true });
    fixture.detectChanges();

    expect(page.tracks()[0].isPublic).toBe(true);
    expect(fixture.nativeElement.querySelector('.badge')?.textContent).toContain('Publique');
    expect(fixture.nativeElement.querySelector('button.visibility').getAttribute('aria-checked')).toBe('true');
    http.match((r) => r.url.endsWith('/comments')).forEach((r) => r.flush([])); // commentaires (Mission 9)
    http.verify();
  });

  it("en cas d'erreur serveur, la piste reste privée", () => {
    const fixture = TestBed.createComponent(TracksPageComponent);
    const page = fixture.componentInstance;
    http.expectOne((r) => r.url === '/api/tracks').flush({ items: [track], page: 1, limit: 5, total: 1, pages: 1 });

    page.toggleVisibility(page.tracks()[0]);
    http
      .expectOne('/api/tracks/t1/visibility')
      .flush({ message: 'Erreur' }, { status: 500, statusText: 'Server Error' });

    expect(page.tracks()[0].isPublic).toBeFalsy();
    expect(page.togglingId()).toBeUndefined();
    http.match((r) => r.url.endsWith('/comments')).forEach((r) => r.flush([])); // commentaires (Mission 9)
    http.verify();
  });

  // Mission 9 : partage avec des amis.
  it('partage une piste avec un ami coché, puis affiche le badge « Partagée · 1 »', () => {
    const fixture = TestBed.createComponent(TracksPageComponent);
    const page = fixture.componentInstance;
    http.expectOne((r) => r.url === '/api/tracks').flush({ items: [track], page: 1, limit: 5, total: 1, pages: 1 });
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button.share') as HTMLButtonElement).click();
    http.expectOne('/api/friends').flush({ friends: [{ id: 'u2', name: 'Karim', requestId: 'f1' }], incoming: [], outgoing: [] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.sheet')?.textContent).toContain('Karim');

    (fixture.nativeElement.querySelector('.share-row input') as HTMLInputElement).click();
    (fixture.nativeElement.querySelector('.sheet-actions button:last-child') as HTMLButtonElement).click();
    const put = http.expectOne('/api/tracks/t1/shares');
    expect(put.request.body).toEqual({ userIds: ['u2'] });
    put.flush({ ...track, sharedWith: ['u2'] });
    fixture.detectChanges();

    expect(page.shareFor()).toBeUndefined();
    expect(fixture.nativeElement.querySelector('.badge.shared')?.textContent).toContain('Partagée · 1');
    http.verify();
  });

  it('décocher le dernier ami arrête le partage (liste vide)', () => {
    const fixture = TestBed.createComponent(TracksPageComponent);
    http.expectOne((r) => r.url === '/api/tracks').flush({ items: [{ ...track, sharedWith: ['u2'] }], page: 1, limit: 5, total: 1, pages: 1 });
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.share') as HTMLButtonElement).click();
    http.expectOne('/api/friends').flush({ friends: [{ id: 'u2', name: 'Karim', requestId: 'f1' }], incoming: [], outgoing: [] });
    fixture.detectChanges();
    const box = fixture.nativeElement.querySelector('.share-row input') as HTMLInputElement;
    expect(box.checked).toBe(true);
    box.click();
    (fixture.nativeElement.querySelector('.sheet-actions button:last-child') as HTMLButtonElement).click();
    const put = http.expectOne('/api/tracks/t1/shares');
    expect(put.request.body).toEqual({ userIds: [] });
    put.flush({ ...track, sharedWith: [] });
    http.verify();
  });

  it('renommer : le crayon ouvre un champ, Entrée envoie le nouveau titre et met la ligne à jour', () => {
    const fixture = TestBed.createComponent(TracksPageComponent);
    const page = fixture.componentInstance;
    http.expectOne((r) => r.url === '/api/tracks').flush({ items: [track], page: 1, limit: 5, total: 1, pages: 1 });
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    (el.querySelector('.rename-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    const input = el.querySelector('.rename-input') as HTMLInputElement;
    expect(input.value).toBe('Blues en La');
    input.value = '  Blues en La (live)  ';
    input.dispatchEvent(new Event('input'));
    (el.querySelector('.rename') as HTMLFormElement).dispatchEvent(new Event('submit'));

    const req = http.expectOne('/api/tracks/t1/title');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ title: 'Blues en La (live)' });
    req.flush({ ...track, title: 'Blues en La (live)' });
    fixture.detectChanges();
    expect(page.editingId()).toBeUndefined();
    expect(el.querySelector('.track-info h3')?.textContent).toContain('Blues en La (live)');
  });

  it('renommer : Échap annule sans rien envoyer', () => {
    const fixture = TestBed.createComponent(TracksPageComponent);
    http.expectOne((r) => r.url === '/api/tracks').flush({ items: [track], page: 1, limit: 5, total: 1, pages: 1 });
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelector('.rename-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    el.querySelector('.rename-input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('.rename-input')).toBeNull();
    http.expectNone('/api/tracks/t1/title');
  });
});
