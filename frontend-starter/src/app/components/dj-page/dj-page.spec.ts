import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { fakeAudioContext } from '../../shared/utils/moroccan-synth.spec';
import { RHYTHMS } from '../../shared/utils/rhythms';
import { DjPageComponent } from './dj-page';

describe('DjPageComponent (table marocaine)', () => {
  let engine: AudioEngineService;
  let fake: ReturnType<typeof fakeAudioContext>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    engine = TestBed.inject(AudioEngineService);
    fake = fakeAudioContext(3);
    vi.spyOn(engine, 'audioContext').mockReturnValue(fake.ctx as unknown as AudioContext);
  });
  afterEach(() => vi.useRealTimers());

  function render() {
    const fixture = TestBed.createComponent(DjPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('16 pads aux couleurs des 4 familles, avec leur touche', () => {
    const el: HTMLElement = render().nativeElement;
    const pads = el.querySelectorAll('.pad');
    expect(pads).toHaveLength(16);
    expect(pads[0].textContent).toContain('Doum');
    expect(pads[0].getAttribute('data-family')).toBe('percussion');
    expect(pads[4].querySelector('.pad-key')?.textContent).toBe('A');
  });

  it('frapper un pad joue le son tout de suite et l’allume', () => {
    const fixture = render();
    (fixture.nativeElement.querySelector('.pad') as HTMLButtonElement).dispatchEvent(new Event('pointerdown'));
    fixture.detectChanges();
    expect(fake.started.some((s) => s.at === 3)).toBe(true);
    expect(fixture.nativeElement.querySelector('.pad.lit')).not.toBeNull();
  });

  it('clavier : la touche A (position Q en QWERTY) joue les qraqeb ; rien quand on écrit dans un champ', () => {
    const fixture = render();
    const page = fixture.componentInstance;
    const hit = vi.spyOn(page, 'hit');
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
    expect(hit).toHaveBeenCalledWith('qraqeb');
    const input = document.createElement('input'); // champ texte
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', bubbles: true }));
    expect(hit).toHaveBeenCalledTimes(1);
    input.remove();
  });

  it('choisir un rythme charge sa grille et son tempo ; cliquer une case la coche', () => {
    const fixture = render();
    const page = fixture.componentInstance;
    const chaabi = RHYTHMS.find((r) => r.id === 'chaabi')!;
    page.loadRhythm(chaabi);
    fixture.detectChanges();
    expect(page.bpm()).toBe(112);
    expect(fixture.nativeElement.querySelectorAll('.lane')[0].querySelectorAll('.step')).toHaveLength(16);
    expect(page.grid()['ka'][0]).toBe(false);
    page.toggleStep('ka', 0);
    expect(page.grid()['ka'][0]).toBe(true);
  });

  it('lecture : les cases cochées sont jouées à l’heure de leur pas ; Espace arrête', () => {
    vi.useFakeTimers();
    const fixture = render();
    const page = fixture.componentInstance;
    page.loadRhythm({ id: 't', label: 'Test', bpm: 120, steps: 16, pattern: { doum: 'x...............' } });
    page.start();
    expect(page.running()).toBe(true);
    // Premier pas programmé 50 ms à l'avance.
    expect(fake.started.some((s) => Math.abs(s.at - 3.05) < 1e-9)).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    expect(page.running()).toBe(false);
    expect(page.currentStep()).toBe(-1);
  });

  it('crossfader : à gauche le morceau à plein volume, à droite la table seule ; volume rendu en quittant', () => {
    engine.setVolume(0.8);
    const fixture = render();
    const page = fixture.componentInstance;
    const setVolume = vi.spyOn(engine, 'setVolume');
    page.setFader(0);
    expect(setVolume).toHaveBeenLastCalledWith(0.8);
    page.setFader(1);
    expect(setVolume.mock.lastCall![0]).toBeCloseTo(0);
    fixture.destroy();
    expect(setVolume).toHaveBeenLastCalledWith(0.8);
  });

  it('filtre DJ : vers la gauche il devient passe-bas', () => {
    const fixture = render();
    const page = fixture.componentInstance;
    page.hit('doum'); // construit la chaîne d'effets
    page.setFilter(-1);
    const graph = (page as unknown as { graph: { filter: { type: string; frequency: { value: number } } } }).graph;
    expect(graph.filter.type).toBe('lowpass');
    expect(graph.filter.frequency.value).toBe(150);
  });
});
