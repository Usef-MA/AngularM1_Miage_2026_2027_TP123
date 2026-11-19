import { TestBed } from '@angular/core/testing';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { NowPlayingComponent } from './now-playing';
import { lanternThemeFor } from '../../shared/utils/lantern';
import { zelligeFor } from '../../shared/utils/cover-art';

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

  it('chaque image lit le volume des vu-mètres', () => {
    const fixture = open();
    const levels = vi.spyOn(engine, 'readLevels').mockReturnValue([0.8, 0.6]);
    fixture.componentInstance.tick(1000);
    expect(levels).toHaveBeenCalled();
  });

  it('signale au moteur qu’il est ouvert, puis fermé', () => {
    const fixture = open();
    expect(engine.immersive()).toBe(true);
    fixture.destroy();
    expect(engine.immersive()).toBe(false);
  });

  it('le fond prend la couleur de la pochette du morceau, et change avec lui', () => {
    const fixture = open();
    const host: HTMLElement = fixture.nativeElement;
    const expected = lanternThemeFor(zelligeFor('t1').palette).room;
    expect(fixture.componentInstance.theme().room).toBe(expected);
    expect(host.style.background).toContain(expected.replace(/, /g, ', '));

    fixture.componentRef.setInput('seed', 'autre-piste');
    fixture.detectChanges();
    expect(fixture.componentInstance.theme().room).toBe(lanternThemeFor(zelligeFor('autre-piste').palette).room);
  });
});
