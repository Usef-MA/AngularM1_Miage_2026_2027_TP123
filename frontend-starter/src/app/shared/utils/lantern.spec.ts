import { hexToRgb, lanternThemeFor, mix, WARM_LANTERN } from './lantern';
import { MOROCCO, zelligeFor } from './cover-art';
import { drawLantern, LANTERN_MAX_SIZE, LANTERN_RINGS, lanternHoles, lanternIntensity, lanternResolution } from './lantern';

describe('lantern (lumière de lanterne)', () => {
  it('7 anneaux de 6 + 4n étoiles : 154 trous de lumière', () => {
    const expected = Array.from({ length: LANTERN_RINGS }, (_, i) => 6 + 4 * (i + 1)).reduce((a, b) => a + b, 0);
    expect(expected).toBe(154);
    expect(lanternHoles(1200, 800)).toHaveLength(154);
  });

  it('plus loin du centre : étoiles plus grandes et plus pâles', () => {
    const holes = lanternHoles(1000, 1000);
    const first = holes[0];
    const last = holes[holes.length - 1];
    const distance = (h: { x: number; y: number }) => Math.hypot(h.x - 500, h.y - 500);
    expect(distance(last)).toBeGreaterThan(distance(first));
    expect(last.size).toBeGreaterThan(first.size);
    expect(last.alpha).toBeLessThan(first.alpha);
  });

  it('la rotation déplace les étoiles, un anneau sur deux dans l’autre sens', () => {
    const still = lanternHoles(1000, 1000, 0);
    const turned = lanternHoles(1000, 1000, 0.5);
    expect(turned[0].angle - still[0].angle).toBeCloseTo(0.5); // anneau 1
    expect(turned[10].angle - still[10].angle).toBeCloseTo(-0.5); // anneau 2 (indices 10 à 23)
  });

  it('lanternIntensity : jamais éteinte, jamais au-delà de 1', () => {
    expect(lanternIntensity(0)).toBe(0.5);
    expect(lanternIntensity(1)).toBe(1);
    expect(lanternIntensity(-3)).toBe(0.5);
    expect(lanternIntensity(7)).toBe(1);
  });

  it('drawLantern peint la pièce sombre puis une étoile par trou', () => {
    let fills = 0;
    const first: unknown[] = [];
    const gradient = { addColorStop: () => undefined };
    const ctx = {
      fillStyle: '',
      fillRect: (...args: unknown[]) => first.length || first.push(ctx.fillStyle, ...args),
      createRadialGradient: () => gradient,
      save: () => undefined,
      restore: () => undefined,
      beginPath: () => undefined,
      moveTo: () => undefined,
      lineTo: () => undefined,
      closePath: () => undefined,
      fill: () => fills++,
    };
    drawLantern(ctx as unknown as CanvasRenderingContext2D, 800, 600, 0.5, 0);
    expect(first).toEqual(['#120d0a', 0, 0, 800, 600]);
    expect(fills).toBe(154);
  });

  // Correction de fluidité
  it('lanternResolution : 1 pixel par point, 1 600 pixels au maximum', () => {
    expect(lanternResolution(1280, 800)).toEqual({ width: 1280, height: 800 });
    expect(lanternResolution(3200, 2000)).toEqual({ width: LANTERN_MAX_SIZE, height: 1000 });
    expect(lanternResolution(0, 0)).toEqual({ width: 0, height: 0 });
  });

  it('avec l’image modèle : 154 copies (drawImage), aucun flou recalculé', () => {
    let fills = 0;
    let shadows = 0;
    const images: number[][] = [];
    const gradient = { addColorStop: () => undefined };
    const ctx = {
      fillStyle: '',
      globalAlpha: 1,
      globalCompositeOperation: '',
      set shadowBlur(_v: number) { shadows++; },
      fillRect: () => undefined,
      createRadialGradient: () => gradient,
      save: () => undefined,
      restore: () => undefined,
      fill: () => fills++,
      drawImage: (_img: unknown, ...box: number[]) => images.push(box),
    };
    drawLantern(ctx as unknown as CanvasRenderingContext2D, 800, 600, 0.5, 0, {} as CanvasImageSource);
    expect(images).toHaveLength(154);
    expect(fills).toBe(0);
    expect(shadows).toBe(0);
    // L'image est centrée sur le trou de lumière.
    const hole = lanternHoles(800, 600, 0)[0];
    const [x, y, w] = images[0];
    expect(x + w / 2).toBeCloseTo(hole.x);
    expect(y + w / 2).toBeCloseTo(hole.y);
  });

  // Fond adapté à la pochette du morceau
  it('hexToRgb et mix', () => {
    expect(hexToRgb('#c4572e')).toEqual([196, 87, 46]);
    expect(mix('#000000', '#ffffff', 0.5)).toEqual([128, 128, 128]);
    expect(mix('#2446c8', '#000000', 0)).toEqual([36, 70, 200]);
  });

  it('lanternThemeFor : pièce très sombre de la couleur du carreau, lumière chaude teintée, lueurs des deux autres couleurs', () => {
    const palette = { bg: MOROCCO.majorelle, a: MOROCCO.craie, b: MOROCCO.safran, c: MOROCCO.fes };
    const theme = lanternThemeFor(palette);
    expect(theme.room).toBe('rgb(4, 8, 24)'); // bleu Majorelle à 12 %
    expect(theme.light).toEqual(mix(MOROCCO.craie, '#ffd9a0', 0.5));
    expect(theme.accents).toEqual([hexToRgb(MOROCCO.safran), hexToRgb(MOROCCO.fes)]);
  });

  it('deux morceaux différents → deux ambiances différentes', () => {
    const rooms = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((seed) => lanternThemeFor(zelligeFor(seed + '-piste').palette).room));
    expect(rooms.size).toBeGreaterThan(1);
  });

  it('drawLantern peint la pièce à la couleur du thème, puis les deux lueurs', () => {
    const fills: unknown[] = [];
    const gradient = { addColorStop: () => undefined };
    const ctx = {
      fillStyle: '' as unknown,
      globalAlpha: 1,
      globalCompositeOperation: '',
      fillRect() { fills.push(this.fillStyle); },
      createRadialGradient: () => ({ ...gradient }),
      save: () => undefined,
      restore: () => undefined,
      drawImage: () => undefined,
    };
    const theme = lanternThemeFor(zelligeFor('piste-1').palette);
    drawLantern(ctx as unknown as CanvasRenderingContext2D, 400, 300, 0, 0, {} as CanvasImageSource, theme);
    expect(fills[0]).toBe(theme.room);
    expect(fills).toHaveLength(4); // pièce + 2 lueurs + halo
    expect(WARM_LANTERN.room).toBe('#120d0a'); // sans morceau : la lanterne d'origine
  });
});
