import { drawTileCover, GLAZES, MANGANESE, tileCover } from './cover-tiles';

/*
 * L'affiche d'une prise (comme une affiche de concert à Jemaa el-Fna) :
 * une image PNG à partager, dessinée dans un canvas, sans rien envoyer.
 *
 *   ┌───────────────────────────┐
 *   │  zellige de la pochette   │  ← mêmes carreaux que la pochette, en plus fin
 *   │  (fondu vers la nuit)     │
 *   │ DAR SOUT · دار الصوت      │
 *   │ Titre de la prise         │
 *   │ par Youssef               │
 *   │ ▁▃▇▅▂▆▇▃▁ (onde de voix)  │
 *   │ 96 BPM · Chaâbi · 30 nov. │
 *   └───────────────────────────┘
 */

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1350;

export interface PosterData {
  title: string;
  artist: string;
  /** Onde de la voix (valeurs 0 à 1). */
  wave: number[];
  /** Ligne du bas : tempo, percus, effets… */
  details: string[];
  date: Date;
}

/**
 * Coupe un texte en lignes qui tiennent dans `maxWidth` (mesurées par `measure`),
 * au plus `maxLines` ; la dernière finit par « … » si tout ne rentre pas.
 */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number, maxLines = 2): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const next = line ? line + ' ' + words[i] : words[i];
    if (measure(next) <= maxWidth || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = words[i];
    if (lines.length === maxLines) {
      line = '';
      lines[maxLines - 1] = ellipsis(lines[maxLines - 1], maxWidth, measure);
      return lines;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function ellipsis(line: string, maxWidth: number, measure: (s: string) => number): string {
  let out = line;
  while (out.length > 1 && measure(out + '…') > maxWidth) out = out.slice(0, -1).trimEnd();
  return out + '…';
}

/** Ligne du bas de l'affiche : les infos présentes, séparées par « · », puis la date. */
export function posterFooter(details: (string | null | undefined | false)[], date: Date): string {
  const day = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return [...details.filter((d): d is string => !!d), day].join('  ·  ');
}

/** Regroupe l'onde en `count` barres plus épaisses (le maximum de chaque groupe), lisibles sur une affiche. */
export function coarseWave(wave: number[], count: number): number[] {
  if (!wave.length) return new Array<number>(count).fill(0);
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * wave.length) / count);
    const to = Math.max(from + 1, Math.floor(((i + 1) * wave.length) / count));
    return Math.max(...wave.slice(from, to));
  });
}

/** Dessine l'affiche dans un canvas de POSTER_WIDTH × POSTER_HEIGHT. */
export function drawPoster(ctx: CanvasRenderingContext2D, data: PosterData, font = 'Instrument Sans, system-ui, sans-serif'): void {
  const W = POSTER_WIDTH;
  const H = POSTER_HEIGHT;
  const cover = tileCover(data.title, 6);
  const night = MANGANESE.hex;
  const safran = GLAZES[1].hex;
  const cream = '#F1EBE3';

  ctx.fillStyle = night;
  ctx.fillRect(0, 0, W, H);

  // Le zellige en haut, qui se fond dans la nuit.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, 700);
  ctx.clip();
  drawTileCover(ctx, W, cover, false);
  ctx.restore();
  const fade = ctx.createLinearGradient(0, 260, 0, 700);
  fade.addColorStop(0, night + '00');
  fade.addColorStop(1, night);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, 701);

  // Cadre fin, comme une affiche imprimée.
  ctx.strokeStyle = safran;
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  const left = 96;
  const width = W - left * 2;
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = safran;
  ctx.font = `700 30px ${font}`;
  ctx.fillText('DAR SOUT', left, 700);
  ctx.font = `400 34px "Aref Ruqaa", serif`;
  ctx.fillText('دار الصوت', left + ctx.measureText('DAR SOUT').width + 60, 700);

  ctx.fillStyle = cream;
  ctx.font = `700 92px ${font}`;
  const lines = wrapLines(data.title, width, (s) => ctx.measureText(s).width, 2);
  lines.forEach((line, i) => ctx.fillText(line, left, 806 + i * 100));
  let y = 806 + (lines.length - 1) * 100 + 70;

  ctx.fillStyle = cream + 'B3';
  ctx.font = `500 40px ${font}`;
  if (data.artist) ctx.fillText('par ' + data.artist, left, y);

  // L'onde de la voix, aux couleurs de la pochette.
  y += 70;
  const waveHeight = 170;
  const bars = coarseWave(data.wave, 64);
  const step = width / bars.length;
  bars.forEach((v, i) => {
    const h = Math.max(8, v * waveHeight);
    ctx.fillStyle = cover.colors[i % cover.colors.length].hex;
    ctx.beginPath();
    ctx.roundRect(left + i * step, y + (waveHeight - h) / 2, step * 0.62, h, step * 0.31);
    ctx.fill();
  });

  ctx.fillStyle = cream + 'CC';
  ctx.font = `500 30px ${font}`;
  ctx.fillText(posterFooter(data.details, data.date), left, H - 110);
  ctx.fillStyle = cream + '80';
  ctx.font = `400 24px ${font}`;
  ctx.fillText('Enregistré au studio Dar Sout', left, H - 70);
}
