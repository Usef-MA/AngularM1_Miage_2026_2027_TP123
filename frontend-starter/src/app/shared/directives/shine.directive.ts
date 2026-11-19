import { Directive, ElementRef, inject } from '@angular/core';

/** Inclinaison maximale du carreau, en degrés. */
export const SHINE_TILT = 5;

/**
 * Reflet d'émail : quand la souris passe sur l'élément, une lumière suit le
 * pointeur et l'élément s'incline légèrement vers lui, comme un carreau de
 * céramique qu'on tourne vers la fenêtre. La directive ne fait que calculer
 * des variables CSS (--mx, --my, --rx, --ry) ; le rendu est dans styles.css
 * (classe .shine).
 */
@Directive({
  selector: '[appShine]',
  host: {
    class: 'shine',
    '(pointermove)': 'move($event)',
    '(pointerleave)': 'reset()',
  },
})
export class ShineDirective {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  move(event: PointerEvent): void {
    const box = this.element.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // Position du pointeur dans l'élément, de 0 à 1.
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
    const style = this.element.style;
    style.setProperty('--mx', `${Math.round(x * 100)}%`);
    style.setProperty('--my', `${Math.round(y * 100)}%`);
    style.setProperty('--ry', `${((x - 0.5) * 2 * SHINE_TILT).toFixed(2)}deg`);
    style.setProperty('--rx', `${((0.5 - y) * 2 * SHINE_TILT).toFixed(2)}deg`);
  }

  reset(): void {
    this.element.style.setProperty('--rx', '0deg');
    this.element.style.setProperty('--ry', '0deg');
  }
}
