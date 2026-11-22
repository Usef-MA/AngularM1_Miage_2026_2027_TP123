import { TestBed } from '@angular/core/testing';
import { JOINTS, tileCover } from '../../shared/utils/cover-tiles';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { CoverComponent } from './cover';

/** Faux contexte 2D qui note les rectangles remplis et leur couleur. */
function fakeContext() {
  const rects: { args: number[]; color: unknown }[] = [];
  const gradient = { addColorStop: () => undefined };
  const ctx: Record<string, unknown> = {};
  for (const name of ['save', 'restore', 'translate', 'rotate', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'arc', 'arcTo', 'clip']) {
    ctx[name] = () => undefined;
  }
  ctx['fillRect'] = (...args: number[]) => rects.push({ args, color: ctx['fillStyle'] });
  ctx['createRadialGradient'] = () => gradient;
  ctx['createLinearGradient'] = () => gradient;
  return { ctx, rects };
}

describe('CoverComponent', () => {
  function render(seed: string, scrim = true) {
    const fixture = TestBed.createComponent(CoverComponent);
    fixture.componentRef.setInput('seed', seed);
    fixture.componentRef.setInput('scrim', scrim);
    fixture.detectChanges();
    TestBed.tick();
    return fixture;
  }

  it('dessine les carreaux de la piste : joint à la couleur de son fond (C2b)', () => {
    const { ctx, rects } = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const fixture = render('piste-1');
    expect(fixture.nativeElement.querySelector('canvas')).not.toBeNull();
    expect(rects[0].color).toBe(JOINTS[tileCover('piste-1').background.hex]);
    expect(fixture.componentInstance.colors()).toEqual(tileCover('piste-1').colors);
  });

  it("sans ombre (petites pochettes), le bas n'est pas assombri", () => {
    const withScrim = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(withScrim.ctx as never);
    render('piste-1', true);
    const without = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(without.ctx as never);
    render('piste-1', false);
    expect(without.rects.length).toBe(withScrim.rects.length - 1);
  });

  it('ne plante pas quand le navigateur ne fournit pas de contexte 2D', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(() => render('piste-1')).not.toThrow();
  });

  // Pochette vivante
  it("tick() lit le volume des vu-mètres et redessine le carreau", () => {
    const { ctx, rects } = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const engine = TestBed.inject(AudioEngineService);
    const levels = vi.spyOn(engine, 'readLevels').mockReturnValue([0.6, 0.4]);
    const fixture = render('piste-1');
    const before = rects.length;

    fixture.componentInstance.tick(1000);
    fixture.componentInstance.tick(1016);

    expect(levels).toHaveBeenCalledTimes(2);
    expect(rects.length).toBeGreaterThan(before);
  });

  it("ne s'anime que si elle est « vivante » ET que la musique joue", () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    // Angular utilise aussi requestAnimationFrame : on lit donc l'état de la boucle du composant.
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42);
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    const engine = TestBed.inject(AudioEngineService);
    const fixture = render('piste-1');
    const loop = () => (fixture.componentInstance as unknown as { frame: number }).frame;

    engine.playing.set(true);
    TestBed.tick();
    expect(loop()).toBe(0); // pas vivante

    fixture.componentRef.setInput('live', true);
    TestBed.tick();
    expect(loop()).toBe(42); // vivante + lecture

    engine.playing.set(false);
    TestBed.tick();
    expect(loop()).toBe(0); // pause : arrêt
    expect(cancel).toHaveBeenCalledWith(42);
  });

  it("écran plein écran ouvert : les pochettes cachées dessous s'arrêtent, pas la sienne", () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
    const engine = TestBed.inject(AudioEngineService);
    engine.playing.set(true);
    const hidden = render('piste-1');
    hidden.componentRef.setInput('live', true);
    const big = render('piste-1');
    big.componentRef.setInput('live', true);
    big.componentRef.setInput('immersive', true);
    TestBed.tick();
    const loop = (f: typeof hidden) => (f.componentInstance as unknown as { frame: number }).frame;
    expect(loop(hidden)).toBe(7);

    engine.immersive.set(true);
    TestBed.tick();
    expect(loop(hidden)).toBe(0);
    expect(loop(big)).toBe(7);

    engine.immersive.set(false);
    TestBed.tick();
    expect(loop(hidden)).toBe(7);
  });
});
