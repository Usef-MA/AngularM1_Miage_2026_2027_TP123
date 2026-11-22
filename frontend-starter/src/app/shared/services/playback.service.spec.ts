import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AudioEngineService } from './audio-engine.service';
import { PlaybackService } from './playback.service';
import { TempoService } from './tempo.service';
import { AuthService } from './auth.service';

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
    expect(playback.current()).toMatchObject({ id: 't1', title: 'Blues' });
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

  it('bpm : tempo connu de la piste, sinon celui détecté par TempoService', () => {
    const tempo = TestBed.inject(TempoService);
    const ensure = vi.spyOn(tempo, 'ensure').mockResolvedValue(null);
    playback.play({ id: 't1', title: 'Blues', bpm: 92 });
    expect(playback.bpm()).toBe(92);
    const blob = new Blob(['son']);
    http.expectOne('/api/tracks/t1/audio').flush(blob);
    expect(ensure).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }), expect.any(Blob));

    playback.play({ id: 't2', title: 'Chaâbi' });
    expect(playback.bpm()).toBeNull();
    tempo.known.set({ t2: 128 });
    expect(playback.bpm()).toBe(128);
    http.expectOne('/api/tracks/t2/audio').flush(blob);
  });

  it('record (Studio > Record) : lance l’instru et demande le panneau Enregistrer ; déjà en cours : pas de retéléchargement', () => {
    playback.record({ id: 't1', title: 'Taliouine', bpm: 82 });
    expect(playback.recordPending()).toBe(true);
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(['son']));
    playback.recordPending.set(false);
    playback.record({ id: 't1', title: 'Taliouine', bpm: 82 });
    expect(playback.recordPending()).toBe(true);
    expect(engine.toggle).not.toHaveBeenCalled(); // ni pause ni nouveau téléchargement
  });

  describe('carte « Reprendre » (Accueil)', () => {
    beforeEach(() => {
      localStorage.clear();
      TestBed.inject(AuthService).currentUser.set({ id: 'me', name: 'Youssef', email: '', createdAt: '' });
      TestBed.tick();
    });
    const stored = () => JSON.parse(localStorage.getItem('darsout-resume:me') ?? 'null');

    it('enregistre la piste, puis la position toutes les 5 s et à la pause', () => {
      playback.play({ id: 't1', title: 'Taliouine', bpm: 82 });
      http.expectOne('/api/tracks/t1/audio').flush(new Blob(['son']));
      engine.playing.set(true);
      TestBed.tick();
      expect(stored()).toMatchObject({ id: 't1', title: 'Taliouine', position: 0 });
      engine.currentTime.set(3);
      TestBed.tick();
      expect(stored().position).toBe(0); // moins de 5 s : rien
      engine.currentTime.set(6);
      TestBed.tick();
      expect(stored().position).toBe(6);
      engine.currentTime.set(8);
      engine.playing.set(false);
      TestBed.tick();
      expect(stored().position).toBe(8); // pause : enregistrée tout de suite
      expect(playback.lastPlayed()).toMatchObject({ id: 't1', position: 8 });
    });

    it('reprendre : relance la piste puis rejoint la position quand elle est chargée', () => {
      const seek = vi.spyOn(engine, 'seek').mockImplementation(() => undefined);
      playback.resume({ id: 't2', title: 'Krakeb 140', bpm: 140, position: 42, duration: 120, at: '' });
      http.expectOne('/api/tracks/t2/audio').flush(new Blob(['son']));
      TestBed.tick();
      expect(seek).not.toHaveBeenCalled(); // durée encore inconnue
      engine.duration.set(120);
      TestBed.tick();
      expect(seek).toHaveBeenCalledWith(42);
    });

    it('reprendre au-delà de la vraie fin de la piste : on repart du début', () => {
      const seek = vi.spyOn(engine, 'seek').mockImplementation(() => undefined);
      playback.resume({ id: 't3', title: 'Taliouine', bpm: 82, position: 102, duration: 0, at: '' });
      http.expectOne('/api/tracks/t3/audio').flush(new Blob(['son']));
      engine.duration.set(23);
      TestBed.tick();
      expect(seek).not.toHaveBeenCalled();
    });

    it('relit la dernière piste du compte connecté', () => {
      localStorage.setItem('darsout-resume:u2', JSON.stringify({ id: 't9', title: 'Nuit à Fès', position: 10, duration: 60 }));
      TestBed.inject(AuthService).currentUser.set({ id: 'u2', name: 'Sanaa', email: '', createdAt: '' });
      TestBed.tick();
      expect(playback.lastPlayed()?.title).toBe('Nuit à Fès');
    });
  });
});
