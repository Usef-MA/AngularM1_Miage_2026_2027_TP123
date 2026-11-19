import { afterRenderEffect, Component, ElementRef, input, OnDestroy, viewChild } from '@angular/core';
import { drawZellige, zelligeFor } from '../../shared/utils/cover-art';

/**
 * Pochette « zellige » d'une piste. Le composant prend la taille que lui
 * donne son parent (CSS) et dessine le carreau à la résolution réelle de
 * l'écran. Il redessine si la graine change ou si sa taille change.
 */
@Component({
  selector: 'app-cover',
  template: '<canvas #canvas aria-hidden="true"></canvas>',
  styles: `
    :host { display: block; position: relative; overflow: hidden; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  `,
})
export class CoverComponent implements OnDestroy {
  /** Identifiant de la piste : il détermine le motif et les couleurs. */
  readonly seed = input.required<string>();
  /** Assombrit le bas du carreau pour un titre écrit par-dessus. */
  readonly scrim = input(true);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private observer?: ResizeObserver;

  constructor() {
    afterRenderEffect(() => this.draw(this.seed(), this.scrim()));
  }

  draw(seed: string, scrim: boolean): void {
    const canvas = this.canvas().nativeElement;
    this.watchSize(canvas);
    const context = canvas.getContext('2d');
    if (!context) return;
    const size = Math.max(1, Math.round(canvas.clientWidth * (window.devicePixelRatio || 1)));
    canvas.width = canvas.height = size;
    drawZellige(context, size, zelligeFor(seed), scrim);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  /** Une grille qui change de colonnes redimensionne la pochette : on redessine net. */
  private watchSize(canvas: HTMLCanvasElement): void {
    if (this.observer || typeof ResizeObserver === 'undefined') return;
    let width = canvas.clientWidth;
    this.observer = new ResizeObserver(() => {
      if (canvas.clientWidth === width) return;
      width = canvas.clientWidth;
      this.draw(this.seed(), this.scrim());
    });
    this.observer.observe(canvas);
  }
}
