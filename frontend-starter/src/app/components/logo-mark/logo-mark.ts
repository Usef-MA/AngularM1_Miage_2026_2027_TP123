import { afterNextRender, Component, DestroyRef, ElementRef, inject, input, viewChildren } from '@angular/core';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { barHeight, breathingLevel, LOGO_BAR_FLOOR, LOGO_BARS } from '../../shared/utils/logo';

/**
 * Icône « Bab Agnaou ».
 * - filled : carré arrondi brique, dessin clair (icône d'application) ;
 * - tinted : dessin seul, couleur du texte (currentColor) ; les barres
 *   prennent la couleur --logo-bg (le fond sur lequel l'icône est posée).
 * - animated : les barres suivent la musique (spectre), sinon respirent.
 */
@Component({
  selector: 'app-logo-mark',
  host: {
    '[class]': 'variant()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    'aria-hidden': 'true',
  },
  template: `
    <svg viewBox="0 0 100 100">
      <path class="outer" d="M24 86V60A31 31 0 1 1 76 60V86" />
      <path class="inner" d="M33 86V62A21 21 0 1 1 67 62V86Z" />
      @for (bar of bars; track bar.x) {
        <rect #bar class="bar" [attr.x]="bar.x" [attr.y]="floor - bar.base" width="4.5" [attr.height]="bar.base" rx="2.25" />
      }
    </svg>
  `,
  styles: `
    :host { display: inline-grid; place-items: center; flex-shrink: 0; --fg: currentColor; --bgc: var(--logo-bg, var(--bg)); }
    :host(.filled) { --fg: var(--on-acc); --bgc: var(--acc); background: var(--acc); border-radius: 22.5%; }
    svg { width: 100%; height: 100%; display: block; }
    .outer { fill: none; stroke: var(--fg); stroke-width: 4.5; stroke-linecap: round; }
    .inner { fill: var(--fg); }
    .bar { fill: var(--bgc); }
  `,
})
export class LogoMarkComponent {
  readonly size = input(32);
  readonly variant = input<'filled' | 'tinted'>('filled');
  readonly animated = input(false);

  readonly bars = LOGO_BARS;
  readonly floor = LOGO_BAR_FLOOR;

  private readonly engine = inject(AudioEngineService);
  private readonly rects = viewChildren<ElementRef<SVGRectElement>>('bar');

  constructor() {
    let frame = 0;
    afterNextRender(() => {
      if (!this.animated() || typeof requestAnimationFrame === 'undefined') return;
      const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) return;
      const tick = (now: number) => {
        const levels = this.engine.playing() ? this.engine.readSpectrum(3) : null;
        this.rects().forEach((rect, i) => {
          const level = levels ? levels[i] : breathingLevel(now / 1000, i);
          const height = barHeight(LOGO_BARS[i].base, level);
          rect.nativeElement.setAttribute('height', height.toFixed(2));
          rect.nativeElement.setAttribute('y', (LOGO_BAR_FLOOR - height).toFixed(2));
        });
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(frame));
  }
}
