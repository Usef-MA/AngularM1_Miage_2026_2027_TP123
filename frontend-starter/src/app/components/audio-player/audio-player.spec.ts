import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RecorderService } from '../../shared/services/recorder.service';
import { AuthService } from '../../shared/services/auth.service';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { tileCover } from '../../shared/utils/cover-tiles';
import { AudioPlayerComponent, formatTime, PRESETS } from './audio-player';

describe('AudioPlayerComponent', () => {
  let engine: AudioEngineService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    engine = TestBed.inject(AudioEngineService);
    // Le moteur est espionné : on vérifie seulement ce que le lecteur lui demande.
    vi.spyOn(engine, 'load').mockImplementation(() => undefined);
    vi.spyOn(engine, 'stop').mockImplementation(() => undefined);
    vi.spyOn(engine, 'toggle').mockImplementation(() => undefined);
    vi.spyOn(engine, 'seek').mockImplementation(() => undefined);
    vi.spyOn(engine, 'waveform').mockResolvedValue([0.2, 1, 0.5]);
    // jsdom ne sait pas dessiner dans un canvas : getContext() renvoie null
    // et les fonctions de dessin s'arrêtent tout de suite.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('formatTime() affiche les durées en minutes:secondes', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(7.9)).toBe('0:07');
    expect(formatTime(187)).toBe('3:07');
    expect(formatTime(NaN)).toBe('0:00');
  });

  it('demande au moteur de charger chaque nouvelle URL', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.componentRef.setInput('src', 'blob:piste-1');
    fixture.detectChanges();
    fixture.componentRef.setInput('src', 'blob:piste-2');
    fixture.detectChanges();

    expect(engine.load).toHaveBeenNthCalledWith(1, 'blob:piste-1');
    expect(engine.load).toHaveBeenNthCalledWith(2, 'blob:piste-2');
  });

  it('« Télécharger » enregistre la piste en cours sous son titre avec la bonne extension', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ blob: async () => ({ type: 'audio/mpeg' }) } as unknown as Response);
    const saved: { href: string; download: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved.push({ href: this.href, download: this.download });
    });
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.componentRef.setInput('src', 'blob:http://localhost/piste-1');
    fixture.componentRef.setInput('title', 'Nuit à Fès');
    fixture.detectChanges();

    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.tool.download')!;
    expect(button.disabled).toBe(false);
    await fixture.componentInstance.download();

    expect(saved).toEqual([{ href: 'blob:http://localhost/piste-1', download: 'Nuit à Fès.mp3' }]);
    vi.restoreAllMocks();
  });

  it('« Télécharger » est désactivé tant qu\'aucune piste n\'est chargée', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.tool.download')!;
    expect(button.disabled).toBe(true);
  });

  it('calcule la forme d\'onde de la nouvelle piste', async () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.componentRef.setInput('src', 'blob:piste-1');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(engine.waveform).toHaveBeenCalledWith('blob:piste-1', expect.any(Number));
    expect(fixture.componentInstance.waveform()).toEqual([0.2, 1, 0.5]);
  });

  it('cliquer sur la forme d\'onde déplace la lecture', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    engine.duration.set(180);
    fixture.detectChanges();
    const slider = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wave input')!;

    slider.value = '90';
    slider.dispatchEvent(new Event('input'));

    expect(engine.seek).toHaveBeenCalledWith(90);
  });

  it('les vu-mètres bougent pendant la lecture et retombent à 0 en pause', () => {
    // On garde les fonctions demandées à requestAnimationFrame pour les lancer nous-mêmes.
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
    vi.spyOn(engine, 'readLevels').mockReturnValue([0.5, 0.25]);
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.detectChanges();
    const [left, right] = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.meter');

    engine.playing.set(true);
    fixture.detectChanges();
    frames.splice(0).forEach((frame) => frame(0));
    expect(left.style.getPropertyValue('--level')).toBe('0.5');
    expect(right.style.getPropertyValue('--level')).toBe('0.25');

    engine.playing.set(false);
    fixture.detectChanges();
    expect(left.style.getPropertyValue('--level')).toBe('0');
  });

  it('le bouton lecture / pause appelle engine.toggle()', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.componentRef.setInput('src', 'blob:piste-1');
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.toggle')?.click();

    expect(engine.toggle).toHaveBeenCalledTimes(1);
  });

  it('le bouton Studio ouvre et ferme le panneau égaliseur / balance', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const button = element.querySelector<HTMLButtonElement>('button.studio-toggle')!;

    button.click();
    fixture.detectChanges();
    expect(element.querySelectorAll('.band').length).toBe(3);
    expect(button.getAttribute('aria-expanded')).toBe('true');

    button.click();
    fixture.detectChanges();
    expect(element.querySelector('.studio')).toBeNull();
  });

  it('un préréglage règle les 3 bandes et apparaît comme actif', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    const player = fixture.componentInstance;

    player.applyPreset(PRESETS[1].eq);

    expect(engine.eq()).toEqual({ bass: 2, mid: -8, treble: 0 });
    expect(player.activePreset()).toBe('Jouer par-dessus');
  });

  it('arrête la musique quand le lecteur disparaît', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.detectChanges();

    fixture.destroy();

    expect(engine.stop).toHaveBeenCalled();
  });

  // Mini-projet : identité marocaine
  it('affiche la pochette zellige de la piste et un halo de ses couleurs', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.componentRef.setInput('src', 'blob:piste-1');
    fixture.componentRef.setInput('seed', 't1');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.bar app-cover')).not.toBeNull();
    const glow = el.querySelector('.glow') as HTMLElement;
    const [a, b, c] = tileCover(fixture.componentInstance.title()).colors.map((color) => color.hex);
    for (const color of [a, b, c]) expect(fixture.componentInstance.glow()).toContain(color);
    expect(glow.style.background).toContain('radial-gradient');
  });

  it('sans identifiant de piste : pochette par défaut et pas de halo', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.componentRef.setInput('src', 'blob:piste-1');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-cover')).toBeNull();
    expect(el.querySelector('.glow')).toBeNull();
  });

  it('propose les préréglages Gnaoua et Chaâbi', () => {
    const labels = PRESETS.map((p) => p.label);
    expect(labels).toContain('Gnaoua');
    expect(labels).toContain('Chaâbi');
    expect(PRESETS.find((p) => p.label === 'Gnaoua')?.eq.bass).toBeGreaterThan(0);
  });

  // Mission 8
  it("le bouton plein écran ouvre l'écran « En lecture », Échap le referme", () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.componentRef.setInput('src', 'blob:piste-1');
    fixture.componentRef.setInput('title', 'Blues en La');
    fixture.componentRef.setInput('seed', 't1');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-now-playing')).toBeNull();

    (el.querySelector('button.fullscreen') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('app-now-playing .title')?.textContent).toContain('Blues en La');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('app-now-playing')).toBeNull();
  });

  it('le bouton plein écran est désactivé sans piste', () => {
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('button.fullscreen') as HTMLButtonElement).disabled).toBe(true);
  });

  // Mission 6
  describe('panneau Pratique', () => {
    function openPractice() {
      const fixture = TestBed.createComponent(AudioPlayerComponent);
      fixture.componentRef.setInput('src', 'blob:piste-1');
      fixture.detectChanges();
      (fixture.nativeElement.querySelector('.practice-toggle') as HTMLButtonElement).click();
      fixture.detectChanges();
      return fixture;
    }

    it('s’ouvre et ferme le panneau Studio (un seul panneau à la fois)', () => {
      const fixture = openPractice();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('#practice')).not.toBeNull();
      (el.querySelector('.studio-toggle') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el.querySelector('#practice')).toBeNull();
      expect(el.querySelector('#studio')).not.toBeNull();
    });

    it('A puis B passent par le moteur ; la phrase d’aide suit les étapes', () => {
      const fixture = openPractice();
      const el: HTMLElement = fixture.nativeElement;
      const setA = vi.spyOn(engine, 'setMarkA').mockImplementation(() => engine.markA.set(42));
      const setB = vi.spyOn(engine, 'setMarkB').mockImplementation(() => {
        engine.markA.set(null);
        engine.loop.set({ start: 42, end: 70 });
        return true;
      });
      const [a, b] = Array.from(el.querySelectorAll('.ab .mark')) as HTMLButtonElement[];
      expect(b.disabled).toBe(true);

      a.click();
      fixture.detectChanges();
      expect(setA).toHaveBeenCalled();
      expect(el.querySelector('.loop-status')?.textContent).toContain('A posé à 0:42');

      b.click();
      fixture.detectChanges();
      expect(setB).toHaveBeenCalled();
      expect(el.querySelector('.loop-status')?.textContent).toContain('Boucle 0:42 → 1:10');
    });

    it('B refusé : message d’erreur', () => {
      const fixture = openPractice();
      engine.markA.set(10);
      vi.spyOn(engine, 'setMarkB').mockReturnValue(false);
      fixture.detectChanges();
      (fixture.nativeElement.querySelectorAll('.ab .mark')[1] as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.loop-box .error')?.textContent).toContain('trop courte');
    });

    it('les boutons de vitesse et l’entraîneur pilotent le moteur', () => {
      const fixture = openPractice();
      const el: HTMLElement = fixture.nativeElement;
      const setRate = vi.spyOn(engine, 'setRate');
      (Array.from(el.querySelectorAll('.chips button')) as HTMLButtonElement[]).find((b) => b.textContent?.includes('75 %'))!.click();
      expect(setRate).toHaveBeenCalledWith(0.75);
      fixture.detectChanges();
      expect(el.querySelector('.speed .rate')?.textContent).toContain('75 %');

      const sw = el.querySelector('.trainer input') as HTMLInputElement;
      sw.click();
      expect(engine.trainer()).toBe(true);
    });
  });

  // Mission 7
  describe('panneau Enregistrer', () => {
    function openRecord() {
      const fixture = TestBed.createComponent(AudioPlayerComponent);
      fixture.componentRef.setInput('src', 'blob:piste-1');
      fixture.componentRef.setInput('title', 'Blues en La');
      fixture.componentRef.setInput('seed', 'base1');
      fixture.detectChanges();
      (fixture.nativeElement.querySelector('.record-toggle') as HTMLButtonElement).click();
      fixture.detectChanges();
      return fixture;
    }

    it('Studio > Record : la demande du PlaybackService ouvre le panneau Enregistrer', () => {
      const playback = TestBed.inject(PlaybackService);
      const fixture = TestBed.createComponent(AudioPlayerComponent);
      fixture.componentRef.setInput('seed', 'base1');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#record')).toBeNull();
      playback.recordPending.set(true);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('#record')).not.toBeNull();
      expect(playback.recordPending()).toBe(false);
    });

    it('propose d’activer le micro', () => {
      const recorder = TestBed.inject(RecorderService);
      const enable = vi.spyOn(recorder, 'enable').mockResolvedValue();
      const fixture = openRecord();
      const button = fixture.nativeElement.querySelector('.mic-intro button') as HTMLButtonElement;
      expect(button.textContent).toContain('Activer le micro');
      button.click();
      expect(enable).toHaveBeenCalled();
    });

    it('micro actif : sons d’ampli et bouton Enregistrer ; pendant l’enregistrement : Arrêter', () => {
      const recorder = TestBed.inject(RecorderService);
      recorder.state.set('ready');
      vi.spyOn(recorder, 'readInputLevel').mockReturnValue(0);
      const setModel = vi.spyOn(recorder, 'setModel').mockImplementation(() => undefined);
      const start = vi.spyOn(recorder, 'start').mockImplementation(() => recorder.state.set('recording'));
      const fixture = openRecord();
      const el: HTMLElement = fixture.nativeElement;

      const models = Array.from(el.querySelectorAll('.amp-models button')).map((b) => b.textContent?.trim());
      expect(models).toEqual(['Voix', 'Clean', 'Crunch', 'Disto']);
      expect(el.querySelector('.knob')).toBeNull(); // pas de réglages d'ampli pour la voix
      (el.querySelectorAll('.amp-models button')[3] as HTMLButtonElement).click();
      expect(setModel).toHaveBeenCalledWith('disto');

      (el.querySelector('.rec') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(start).toHaveBeenCalled();
      expect(el.querySelector('.rec.on')?.textContent).toContain('Arrêter');
      expect(el.querySelector('.record-toggle')?.classList).toContain('live');
    });

    it('envoie la prise liée à la piste d’origine, puis prévient la page', () => {
      const recorder = TestBed.inject(RecorderService);
      const http = TestBed.inject(HttpTestingController);
      recorder.state.set('recorded');
      recorder.takeUrl.set('blob:prise');
      vi.spyOn(recorder, 'takeFile').mockReturnValue(new File(['son'], 'prise.webm', { type: 'audio/webm' }));
      const discard = vi.spyOn(recorder, 'discard').mockImplementation(() => undefined);
      const fixture = openRecord();
      const added = vi.fn();
      fixture.componentInstance.trackAdded.subscribe(added);

      (fixture.nativeElement.querySelector('.take-actions button') as HTMLButtonElement).click();
      const request = http.expectOne((r) => r.url === '/api/tracks' && r.method === 'POST');
      const body = request.request.body as FormData;
      expect(body.get('basedOn')).toBe('base1');
      expect(String(body.get('title'))).toContain('Prise — Blues en La');
      request.flush({ id: 't2', title: 'Prise — Blues en La (19/11 14:05)' });
      fixture.detectChanges();

      expect(added).toHaveBeenCalledWith(expect.objectContaining({ id: 't2' }));
      expect(discard).toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('.record .success')?.textContent).toContain('Mes prises');
      http.match((r) => r.url.endsWith('/comments')).forEach((r) => r.flush([])); // commentaires (Mission 9)
      http.verify();
    });
  });

  // Mission 9
  describe('commentaires horodatés', () => {
    const comment = (id: string, time: number, authorId = 'u2') => ({ id, trackId: 't1', time, text: 'Bend faux', authorId, authorName: 'Karim', createdAt: '' });

    function open() {
      const http = TestBed.inject(HttpTestingController);
      TestBed.inject(AuthService).currentUser.set({ id: 'me', name: 'Youssef', email: '', createdAt: '' });
      const fixture = TestBed.createComponent(AudioPlayerComponent);
      fixture.componentRef.setInput('src', 'blob:piste-1');
      fixture.componentRef.setInput('seed', 't1');
      fixture.detectChanges();
      TestBed.tick();
      http.expectOne('/api/tracks/t1/comments').flush([comment('c1', 92), comment('c2', 12, 'me')]);
      fixture.detectChanges();
      (fixture.nativeElement.querySelector('.comments-toggle') as HTMLButtonElement).click();
      fixture.detectChanges();
      return { fixture, http };
    }

    it('charge les commentaires de la piste et affiche leur nombre', () => {
      const { fixture } = open();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.comments-toggle .bubble')?.textContent).toContain('2');
      expect(el.querySelectorAll('.comment').length).toBe(2);
    });

    it('cliquer sur l’heure d’un commentaire déplace la lecture', () => {
      const { fixture } = open();
      (fixture.nativeElement.querySelector('.comment .at') as HTMLButtonElement).click();
      expect(engine.seek).toHaveBeenCalledWith(92);
    });

    it('un commentaire garde la position notée quand on a commencé à écrire', () => {
      const { fixture, http } = open();
      engine.currentTime.set(30.04);
      const input = fixture.nativeElement.querySelector('#comment-text') as HTMLInputElement;
      input.dispatchEvent(new Event('focus'));
      engine.currentTime.set(45); // la musique continue pendant qu'on écrit
      input.value = 'Joli vibrato';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      (fixture.nativeElement.querySelector('.comment-form button') as HTMLButtonElement).click();
      const post = http.expectOne((r) => r.url === '/api/tracks/t1/comments' && r.method === 'POST');
      expect(post.request.body).toEqual({ time: 30, text: 'Joli vibrato' });
      post.flush(comment('c3', 30, 'me'));
      fixture.detectChanges();
      expect(fixture.componentInstance.comments().map((c) => c.id)).toEqual(['c2', 'c3', 'c1']);
    });

    it('seul l’auteur voit « Supprimer » sur son commentaire', () => {
      const { fixture, http } = open();
      const removes = fixture.nativeElement.querySelectorAll('.comment .remove');
      expect(removes.length).toBe(1);
      (removes[0] as HTMLButtonElement).click();
      http.expectOne('/api/comments/c2').flush(null);
      expect(fixture.componentInstance.comments().map((c) => c.id)).toEqual(['c1']);
    });
  });
});
