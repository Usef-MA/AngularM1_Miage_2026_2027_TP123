import { drawZellige, hashString, seededRandom, starPoints, ZELLIGE_PALETTES, zelligeFor } from './cover-art';

/**
 * Faux contexte 2D : jsdom ne sait pas dessiner. Chaque appel est noté,
 * ce qui permet de vérifier ce que drawZellige a dessiné.
 */
function fakeContext() {
  const calls: { name: string; args: unknown[]; fillStyle?: unknown }[] = [];
  const gradient = { addColorStop: () => undefined };
  const ctx: Record<string, unknown> = { fillStyle: '', strokeStyle: '', lineWidth: 0, lineJoin: '' };
  for (const name of ['fillRect', 'save', 'restore', 'translate', 'rotate', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'arc']) {
    ctx[name] = (...args: unknown[]) => calls.push({ name, args, fillStyle: ctx['fillStyle'] });
  }
  ctx['createRadialGradient'] = () => gradient;
  ctx['createLinearGradient'] = () => gradient;
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

describe('cover-art (pochettes zellige)', () => {
  it('hashString est stable et distingue des textes proches', () => {
    expect(hashString('piste-1')).toBe(hashString('piste-1'));
    expect(hashString('piste-1')).not.toBe(hashString('piste-2'));
    expect(hashString('')).toBe(0x811c9dc5);
  });

  it('seededRandom : même graine → même suite, valeurs entre 0 et 1', () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const values = Array.from({ length: 20 }, () => a());
    expect(values).toEqual(Array.from({ length: 20 }, () => b()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it('zelligeFor renvoie toujours le même carreau pour le même identifiant', () => {
    expect(zelligeFor('6740f1c2a9b3e1d2c3b4a596')).toEqual(zelligeFor('6740f1c2a9b3e1d2c3b4a596'));
  });

  it('zelligeFor reste dans les choix prévus', () => {
    for (let i = 0; i < 100; i++) {
      const spec = zelligeFor(`piste-${i}`);
      expect(ZELLIGE_PALETTES).toContain(spec.palette);
      expect([2, 3, 4]).toContain(spec.cells);
      expect(['star-cross', 'rosette', 'khatam']).toContain(spec.pattern);
      expect([0, Math.PI / 8]).toContain(spec.tilt);
    }
  });

  it('les pistes ont des carreaux variés (palettes et motifs)', () => {
    const specs = Array.from({ length: 60 }, (_, i) => zelligeFor(`piste-${i}`));
    expect(new Set(specs.map((s) => s.palette)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(specs.map((s) => s.pattern)).size).toBe(3);
  });

  it('starPoints : 16 sommets, alternativement à la distance extérieure et intérieure', () => {
    const points = starPoints(0, 0, 10, 5);
    expect(points).toHaveLength(16);
    expect(Math.hypot(...points[0])).toBeCloseTo(10);
    expect(Math.hypot(...points[1])).toBeCloseTo(5);
    expect(points[0][0]).toBeCloseTo(10); // première branche vers la droite
  });

  it('drawZellige remplit le fond avec la couleur de la palette puis dessine le motif', () => {
    const { ctx, calls } = fakeContext();
    const spec = zelligeFor('abc');
    drawZellige(ctx, 300, spec);
    expect(calls[0]).toEqual({ name: 'fillRect', args: [0, 0, 300, 300], fillStyle: spec.palette.bg });
    expect(calls.filter((c) => c.name === 'fill').length).toBeGreaterThan(10);
  });

  it("drawZellige n'assombrit le bas que si on le demande", () => {
    const withScrim = fakeContext();
    const without = fakeContext();
    drawZellige(withScrim.ctx, 100, zelligeFor('abc'), true);
    drawZellige(without.ctx, 100, zelligeFor('abc'), false);
    const fullRects = (calls: { name: string; args: unknown[] }[]) =>
      calls.filter((c) => c.name === 'fillRect').length;
    // fond + reflet (+ ombre)
    expect(fullRects(without.calls)).toBe(2);
    expect(fullRects(withScrim.calls)).toBe(3);
  });
});
