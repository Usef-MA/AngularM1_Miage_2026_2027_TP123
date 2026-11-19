import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AudioEngineService } from './audio-engine.service';
import { PlaybackService } from './playback.service';

describe('PlaybackService (lecture partagée)', () => {
  let playback: PlaybackService;
  let http: HttpTestingController;
  let engine: AudioEngineService;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:piste');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    playback = TestBed.inject(PlaybackService);
    http = TestBed.inject(HttpTestingController);
    engine = TestBed.inject(AudioEngineService);
    vi.spyOn(engine, 'toggle').mockImplementation(() => undefined);
  });
  afterEach(() => http.verify());

  it('télécharge la piste avec le JWT et expose son URL locale', () => {
    playback.play({ id: 't1', title: 'Blues' });
    expect(playback.current()).toEqual({ id: 't1', title: 'Blues' });
    expect(playback.loading()).toBe(true);
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(['son']));
    expect(playback.audioUrl()).toBe('blob:piste');
    expect(playback.loading()).toBe(false);
  });

  it('la même piste une seconde fois : pause / reprise, sans retéléchargement', () => {
    playback.play({ id: 't1', title: 'Blues' });
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(['son']));
    playback.play({ id: 't1', title: 'Blues' });
    http.expectNone('/api/tracks/t1/audio');
    expect(engine.toggle).toHaveBeenCalledTimes(1);
  });

  it('une réponse arrivée trop tard (autre piste demandée entre-temps) est ignorée', () => {
    playback.play({ id: 't1', title: 'Lente' });
    const slow = http.expectOne('/api/tracks/t1/audio');
    playback.play({ id: 't2', title: 'Rapide' });
    http.expectOne('/api/tracks/t2/audio').flush(new Blob(['son']));
    (URL.createObjectURL as ReturnType<typeof vi.fn>).mockReturnValue('blob:lente');
    slow.flush(new Blob(['son']));
    expect(playback.current()?.id).toBe('t2');
    expect(playback.audioUrl()).toBe('blob:piste');
  });

  it('404 : message « n’est plus disponible »', () => {
    playback.play({ id: 't1', title: 'Blues' });
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(), { status: 404, statusText: 'Not Found' });
    expect(playback.error()).toBe("« Blues » n'est plus disponible.");
  });

  it('stopIf ferme le lecteur seulement si c’est cette piste', () => {
    playback.play({ id: 't1', title: 'Blues' });
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(['son']));
    playback.stopIf('autre');
    expect(playback.current()).toBeDefined();
    playback.stopIf('t1');
    expect(playback.current()).toBeUndefined();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:piste');
  });
});
