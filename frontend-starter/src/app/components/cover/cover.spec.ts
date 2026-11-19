import { TestBed } from '@angular/core/testing';
import { zelligeFor } from '../../shared/utils/cover-art';
import { CoverComponent } from './cover';

/** Faux contexte 2D qui note les rectangles remplis et leur couleur. */
function fakeContext() {
  const rects: { args: number[]; color: unknown }[] = [];
  const gradient = { addColorStop: () => undefined };
  const ctx: Record<string, unknown> = {};
  for (const name of ['save', 'restore', 'translate', 'rotate', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'arc']) {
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

  it('dessine le carreau de la piste : fond à la couleur de sa palette', () => {
    const { ctx, rects } = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const fixture = render('piste-1');
    expect(fixture.nativeElement.querySelector('canvas')).not.toBeNull();
    expect(rects[0].color).toBe(zelligeFor('piste-1').palette.bg);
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
});
