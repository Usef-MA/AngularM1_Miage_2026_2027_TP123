import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { StudioService } from '../../shared/services/studio.service';
import { parseBpm, StudioSessionComponent } from './studio-session';

describe('StudioSessionComponent (Studio v2)', () => {
  let studio: StudioService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'instru-1' }), queryParamMap: convertToParamMap({ title: 'Nuit à Fès', bpm: '96' }) } },
        },
      ],
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    studio = TestBed.inject(StudioService);
    // Pas de WebAudio dans jsdom : le service est espionné.
    vi.spyOn(studio, 'load').mockImplementation(async () => {
      studio.state.set('ready');
      studio.instruDuration.set(100);
      studio.instruWave.set([0.2, 1, 0.5]);
    });
    vi.spyOn(studio, 'close').mockImplementation(() => undefined);
  });

  function open() {
    const fixture = TestBed.createComponent(StudioSessionComponent);
    fixture.detectChanges();
    return fixture;
  }

  /** Simule une prise de 20 s déjà enregistrée. */
  function withVoice() {
    Object.defineProperty(studio, 'hasVoice', { configurable: true, get: () => true });
    studio.voiceWave.set([0.5, 0.7]);
    studio.voiceDuration.set(20);
  }

  it('parseBpm lit le tempo de l\'adresse', () => {
    expect(parseBpm('96')).toBe(96);
    expect(parseBpm('95.6')).toBe(96);
    expect(parseBpm(null)).toBeNull();
    expect(parseBpm('abc')).toBeNull();
    expect(parseBpm('0')).toBeNull();
  });

  it('charge l\'instru de l\'adresse, affiche titre et tempo, et une piste voix vide qui explique quoi faire', () => {
    const fixture = open();
    const el: HTMLElement = fixture.nativeElement;
    expect(studio.load).toHaveBeenCalledWith('instru-1');
    expect(el.querySelector('h1')?.textContent).toContain('Nuit à Fès');
    expect(el.querySelector('.head .muted')?.textContent).toContain('96 BPM');
    expect(el.querySelectorAll('.instru .wave span').length).toBe(3);
    expect(el.querySelector('.voice .placeholder')?.textContent).toContain('Enregistrer');
    expect(el.querySelector('.panel')).toBeNull(); // pas d'effets sans prise
  });

  it('● Enregistrer lance la prise au tempo de l\'instru, puis cale la voix avec le retard mesuré', async () => {
    const record = vi.spyOn(studio, 'record').mockImplementation(async () => studio.measuredOffset.set(-0.18));
    const fixture = open();
    (fixture.nativeElement.querySelector('.rec') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ bpm: 96, scope: 'all', selection: null }));
    expect(fixture.componentInstance.offsetMs()).toBe(-180);
  });

  it('avec une prise : préréglage « Riad », effets sur la sélection seulement', () => {
    withVoice();
    const fixture = open();
    const c = fixture.componentInstance;
    const el: HTMLElement = fixture.nativeElement;
    (Array.from(el.querySelectorAll('.chip')).find((b) => b.textContent?.includes('Riad')) as HTMLButtonElement).click();
    expect(c.fx().reverb).toBeGreaterThan(0);
    expect(c.preset()).toBe('riad');

    c.selection.set({ start: 10, end: 15 });
    c.setScope('selection');
    expect(c.settings()).toEqual(expect.objectContaining({ scope: 'selection', selection: { start: 10, end: 15 } }));
    c.clearSelection();
    expect(c.settings().scope).toBe('all');
  });

  it('« Enregistrer dans Mes prises » calcule le mix et l\'envoie lié à l\'instru', async () => {
    withVoice();
    vi.spyOn(studio, 'render').mockResolvedValue(new Blob(['RIFF'], { type: 'audio/wav' }));
    const http = TestBed.inject(HttpTestingController);
    const fixture = open();
    await fixture.componentInstance.save();
    const req = http.expectOne('/api/tracks');
    const body = req.request.body as FormData;
    expect(body.get('basedOn')).toBe('instru-1');
    expect(String(body.get('title'))).toContain('Prise — Nuit à Fès');
    expect((body.get('audio') as File).type).toBe('audio/wav');
    req.flush({ id: 'p1', title: 'Prise — Nuit à Fès' });
    expect(fixture.componentInstance.message()).toContain('Mes prises');
  });

  it('piste percus : un rythme de la Table calé sur le tempo, et le décompte à la darbouka', () => {
    const fixture = open();
    const c = fixture.componentInstance;
    const el: HTMLElement = fixture.nativeElement;
    expect(c.settings().percs.rhythm).toBeNull();
    (Array.from(el.querySelectorAll('.perc-pick .chip')).find((b) => b.textContent?.includes('Chaâbi')) as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(c.settings().percs).toEqual(expect.objectContaining({ rhythm: 'chaabi' }));
    expect(el.querySelector('.track.percs.on')).not.toBeNull();
    // Un 2ᵉ clic sur le même rythme coupe les percus.
    (el.querySelector('.perc-pick .chip.active') as HTMLButtonElement).click();
    expect(c.percRhythm()).toBeNull();

    studio.countdown.set(4);
    expect(c.countWord()).toBe('Doum');
    studio.countdown.set(1);
    expect(c.countWord()).toBe('Yallah');
  });
});
