import { CHAUX, drawTileCover, fnv1a, GLAZES, JOINTS, MANGANESE, mulberry32, tileCover } from './cover-tiles';

describe('pochettes C2 (carreaux de zellige)', () => {
  it('fnv1a : valeurs de référence 32 bits', () => {
    expect(fnv1a('')).toBe(2166136261);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });

  it('mulberry32 : même graine → même suite, valeurs dans [0, 1[', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('déterministe : même titre → même pochette', () => {
    expect(tileCover('Estrellas')).toEqual(tileCover('Estrellas'));
  });

  it('3 émaux distincts du nuancier, fond chaux ou manganèse', () => {
    for (const title of ['Estrellas', 'Aïta 1929', 'Blues en la', 'Prise 3', '']) {
      const cover = tileCover(title);
      expect(new Set(cover.colors.map((c) => c.hex)).size).toBe(3);
      for (const color of cover.colors) expect(GLAZES).toContain(color);
      expect([CHAUX, MANGANESE]).toContain(cover.background);
    }
  });

  it('16 cases, lignes puis colonnes, valeurs dans les bornes', () => {
    const cover = tileCover('Gnaoua');
    expect(cover.size).toBe(4);
    expect(cover.cells.length).toBe(16);
    cover.cells.forEach((cell, i) => {
      expect(cell.y).toBe(Math.floor(i / 4));
      expect(cell.x).toBe(i % 4);
      expect([0, 1, 2]).toContain(cell.color);
      expect([0, 1, 2, 3]).toContain(cell.quarterTurns);
    });
  });

  it('deux titres différents → deux pochettes différentes', () => {
    expect(tileCover('Estrellas')).not.toEqual(tileCover('Estrellas 2'));
  });

  it('les deux fonds existent sur un échantillon de titres', () => {
    const backgrounds = new Set(Array.from({ length: 40 }, (_, i) => tileCover(`piste ${i}`).background.name));
    expect(backgrounds).toEqual(new Set(['Chaux', 'Manganèse']));
  });

  it('drawTileCover (C2b) : joint en fond, un carreau par case, ombre en option', () => {
    const fills: unknown[] = [];
    const rects: unknown[] = [];
    const gradient = { addColorStop: () => undefined };
    const ctx: Record<string, unknown> = {};
    for (const name of ['save', 'restore', 'translate', 'rotate', 'beginPath', 'moveTo', 'arcTo', 'arc', 'closePath', 'clip']) {
      ctx[name] = () => undefined;
    }
    ctx['fill'] = () => fills.push(ctx['fillStyle']);
    ctx['fillRect'] = () => rects.push(ctx['fillStyle']);
    ctx['createRadialGradient'] = () => gradient;
    ctx['createLinearGradient'] = () => gradient;
    const cover = tileCover('Estrellas');

    drawTileCover(ctx as unknown as CanvasRenderingContext2D, 400, cover, false);
    expect(rects[0]).toBe(JOINTS[cover.background.hex]);
    expect(rects.length).toBe(2); // joint + reflet
    expect(fills.length).toBe(32); // fond du carreau + quart de cercle, 16 fois
    expect(fills.filter((f) => f === cover.background.hex).length).toBe(16);

    rects.length = 0;
    drawTileCover(ctx as unknown as CanvasRenderingContext2D, 400, cover, true);
    expect(rects.length).toBe(3);
  });
});
