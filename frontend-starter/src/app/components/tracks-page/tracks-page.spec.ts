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
});
