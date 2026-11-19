import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { TracksPageComponent } from './tracks-page';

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
    expect(engine.load).toHaveBeenCalledWith('blob:piste-t1');

    page.play(track);

    http.expectNone('/api/tracks/t1/audio');
    expect(engine.toggle).toHaveBeenCalledTimes(1);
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
    expect(button.getAttribute('aria-pressed')).toBe('false');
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
    expect(fixture.nativeElement.querySelector('button.visibility').getAttribute('aria-pressed')).toBe('true');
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
    http.verify();
  });
});
