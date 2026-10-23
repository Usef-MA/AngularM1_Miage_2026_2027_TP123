import { TestBed } from '@angular/core/testing';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { AudioPlayerComponent, formatTime, PRESETS } from './audio-player';

describe('AudioPlayerComponent', () => {
  let engine: AudioEngineService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    engine = TestBed.inject(AudioEngineService);
    // Le moteur est espionné : on vérifie seulement ce que le lecteur lui demande.
    vi.spyOn(engine, 'load').mockImplementation(() => undefined);
    vi.spyOn(engine, 'stop').mockImplementation(() => undefined);
    vi.spyOn(engine, 'toggle').mockImplementation(() => undefined);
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
});
