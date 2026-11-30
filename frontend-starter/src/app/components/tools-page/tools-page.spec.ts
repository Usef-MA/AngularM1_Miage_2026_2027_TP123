import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { ToolsPageComponent } from './tools-page';

/** Faux AudioContext : note les bips programmés par le métronome. */
function fakeContext(sine?: Float32Array) {
  const oscillators: { frequency: { value: number }; startAt?: number }[] = [];
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const node = () => ({ connect: vi.fn((n: unknown) => n), disconnect: vi.fn(), gain: param() });
  const context = {
    currentTime: 5,
    sampleRate: 48000,
    destination: {},
    resume: () => Promise.resolve(),
    createGain: () => node(),
    createOscillator: () => {
      const osc = { frequency: { value: 0 }, connect: vi.fn((n: unknown) => n), start: vi.fn((t: number) => (osc.startAt = t)), stop: vi.fn(), startAt: undefined as number | undefined };
      oscillators.push(osc);
      return osc;
    },
    createMediaStreamSource: () => node(),
    createAnalyser: () => ({ fftSize: 4096, getFloatTimeDomainData: (data: Float32Array) => sine && data.set(sine) }),
  };
  return { context, oscillators };
}

describe('ToolsPageComponent', () => {
  let engine: AudioEngineService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    engine = TestBed.inject(AudioEngineService);
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
  });
  afterEach(() => vi.useRealTimers());

  it('métronome : premier clic accentué (aigu), puis clics normaux ; Stop arrête tout', () => {
    vi.useFakeTimers();
    const { context, oscillators } = fakeContext();
    vi.spyOn(engine, 'audioContext').mockReturnValue(context as unknown as AudioContext);
    const fixture = TestBed.createComponent(ToolsPageComponent);
    const page = fixture.componentInstance;
    page.setBpm(240);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.start') as HTMLButtonElement).click();
    expect(page.running()).toBe(true);
    expect(oscillators[0].frequency.value).toBe(1600);
    expect(oscillators[0].startAt).toBeCloseTo(5.05);

    // Le point du 1er temps s'allume au moment du clic (50 ms plus tard).
    context.currentTime = 5.05;
    vi.advanceTimersByTime(50);
    expect(page.currentBeat()).toBe(0);

    context.currentTime = 5.3;
    vi.advanceTimersByTime(25);
    expect(oscillators[1].frequency.value).toBe(1000);
    expect(oscillators[1].startAt).toBeCloseTo(5.3);
    vi.advanceTimersByTime(1);
    expect(page.currentBeat()).toBe(1);

    (fixture.nativeElement.querySelector('.start') as HTMLButtonElement).click();
    const count = oscillators.length;
    vi.advanceTimersByTime(1000);
    expect(oscillators.length).toBe(count);
    expect(page.currentBeat()).toBe(-1);
  });

  it('tempo : boutons ±, mesure à 3 temps, tap tempo', () => {
    const fixture = TestBed.createComponent(ToolsPageComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelectorAll('.round')[1] as HTMLButtonElement).click();
    expect(page.bpm()).toBe(91);
    (Array.from(el.querySelectorAll('.signatures button')) as HTMLButtonElement[]).find((b) => b.textContent?.includes('3'))!.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.dot').length).toBe(3);
    [0, 600, 1200, 1800].forEach((t) => page.tap(10000 + t));
    expect(page.bpm()).toBe(100);
  });

  it('accordeur : un La un peu haut s’affiche avec la corde La surlignée', async () => {
    const rate = 48000;
    const sine = Float32Array.from({ length: 4096 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 111 * i) / rate));
    const { context } = fakeContext(sine);
    vi.spyOn(engine, 'audioContext').mockReturnValue(context as unknown as AudioContext);
    const track = { stop: vi.fn() };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track] }) },
    });
    const fixture = TestBed.createComponent(ToolsPageComponent);
    const page = fixture.componentInstance;
    await page.startTuner();
    page.listen();
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.note')?.textContent).toContain('La');
    expect(el.querySelector('.cents')?.textContent).toContain('trop haut');
    expect(el.querySelector('.strings li.active')?.textContent).toContain('La');

    page.stopTuner();
    expect(track.stop).toHaveBeenCalled();
    expect(page.note()).toBeNull();
  });

  it('accordeur : micro refusé, message clair', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockRejectedValue(Object.assign(new Error('non'), { name: 'NotAllowedError' })) },
    });
    const fixture = TestBed.createComponent(ToolsPageComponent);
    await fixture.componentInstance.startTuner();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.tuner .error')?.textContent).toContain('refusé');
  });
});
