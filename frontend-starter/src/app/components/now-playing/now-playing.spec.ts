import { TestBed } from '@angular/core/testing';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { NowPlayingComponent } from './now-playing';
import { tileCover } from '../../shared/utils/cover-tiles';

describe('NowPlayingComponent (écran En lecture)', () => {
  let engine: AudioEngineService;

  beforeEach(() => {
    engine = TestBed.inject(AudioEngineService);
    vi.spyOn(engine, 'toggle').mockImplementation(() => undefined);
    vi.spyOn(engine, 'seek').mockImplementation(() => undefined);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  function open() {
    const fixture = TestBed.createComponent(NowPlayingComponent);
    fixture.componentRef.setInput('title', 'Gnaoua Groove en Ré');
    fixture.componentRef.setInput('seed', 't1');
    fixture.detectChanges();
    TestBed.tick();
    return fixture;
  }

  it('est une boîte de dialogue avec le titre et la grande pochette vivante', () => {
    const fixture = open();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.getAttribute('role')).toBe('dialog');
    expect(host.getAttribute('aria-modal')).toBe('true');
    expect(host.querySelector('.title')?.textContent).toContain('Gnaoua Groove en Ré');
    const cover = fixture.debugElement.query((d) => d.name === 'app-cover');
    expect(cover.componentInstance.live()).toBe(true);
  });

  it('met le focus sur « Fermer » à l’ouverture', () => {
    const fixture = open();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.close'));
  });

  it('Échap et le bouton « Fermer » ferment l’écran', () => {
    const fixture = open();
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    (fixture.nativeElement.querySelector('.close') as HTMLButtonElement).click();
    expect(closed).toHaveBeenCalledTimes(2);
  });

  it('lecture / pause et déplacement passent par le moteur', () => {
    const fixture = open();
    (fixture.nativeElement.querySelector('.play') as HTMLButtonElement).click();
    expect(engine.toggle).toHaveBeenCalled();

    engine.duration.set(180);
    fixture.detectChanges();
    const range = fixture.nativeElement.querySelector('.progress input') as HTMLInputElement;
    range.value = '42';
    range.dispatchEvent(new Event('input'));
    expect(engine.seek).toHaveBeenCalledWith(42);
  });

  it('pendant la lecture, chaque image lit les basses et la forme d’onde ; en pause, fond synthétique au tempo', () => {
    const fixture = open();
    const read = vi.spyOn(engine, 'readBackdrop').mockReturnValue(true);
    fixture.componentInstance.tick(1000);
    expect(read).not.toHaveBeenCalled(); // en pause : rien à lire

    engine.playing.set(true);
    fixture.componentInstance.tick(1016);
    fixture.componentInstance.tick(1032);
    expect(read).toHaveBeenCalledTimes(2);
    engine.playing.set(false);
  });

  it('signale au moteur qu’il est ouvert, puis fermé', () => {
    const fixture = open();
    expect(engine.immersive()).toBe(true);
    fixture.destroy();
    expect(engine.immersive()).toBe(false);
  });

  it('le fond prend les couleurs de la pochette, et change avec le morceau', () => {
    const fixture = open();
    expect(fixture.componentInstance.colors()).toEqual(tileCover('Gnaoua Groove en Ré').colors.map((c) => c.hex));
    fixture.componentRef.setInput('title', 'Chaâbi du soir');
    fixture.detectChanges();
    expect(fixture.componentInstance.colors()).toEqual(tileCover('Chaâbi du soir').colors.map((c) => c.hex));
  });

  it('dunes sous 90 BPM, qalam au-dessus ou sans tempo, affiché sous le titre', () => {
    const fixture = open();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.dataset['mode']).toBe('qalam');
    expect(host.querySelector('.tempo')?.textContent).toContain('analyse');

    fixture.componentRef.setInput('bpm', 74);
    fixture.detectChanges();
    expect(host.dataset['mode']).toBe('dunes');
    expect(host.querySelector('.tempo')?.textContent).toContain('74 BPM · Dunes');

    fixture.componentRef.setInput('bpm', 124);
    fixture.detectChanges();
    expect(host.dataset['mode']).toBe('qalam');
  });

  it('la pochette est découpée en arche', () => {
    const host: HTMLElement = open().nativeElement;
    expect(host.querySelector('.arch app-cover')).not.toBeNull();
    expect(host.querySelector('clipPath#np-arch path')?.getAttribute('d')).toContain('A0.4');
  });
});
