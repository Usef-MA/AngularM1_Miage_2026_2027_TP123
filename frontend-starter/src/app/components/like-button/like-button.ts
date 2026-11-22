import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { LikeService } from '../../shared/services/like.service';
import { khatamPath } from '../../shared/utils/khatam';

/** Durée de l'éclat (losanges), en millisecondes. */
const BURST_MS = 600;

/**
 * Bouton « J'aime » (micro-interaction M2) : une étoile à 8 branches (khatam)
 * qui se remplit avec un rebond, et 8 petits losanges qui partent dans l'axe
 * des branches. L'éclat ne joue qu'au clic, pas à l'affichage.
 */
@Component({
  selector: 'app-like-button',
  template: `
    <button
      type="button"
      class="like"
      [class.on]="liked()"
      [class.pop]="pop()"
      (click)="toggle()"
      [attr.aria-pressed]="liked()"
      [attr.aria-label]="(liked() ? 'Ne plus aimer ' : 'J’aime ') + title()"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        @for (angle of sparks; track angle) {
          <path class="spark" [style.--a]="angle + 'deg'" d="M12 1.2L13.1 2.6L12 4L10.9 2.6Z" />
        }
        <path class="star" [attr.d]="star" />
      </svg>
    </button>
  `,
  styles: `
    :host { display: inline-flex; }
    .like { width: 38px; height: 38px; padding: 0; color: var(--muted); background: transparent; border-radius: var(--radius-sm); }
    .like:hover:not(:disabled) { color: var(--text); background: var(--fill); }
    .like.on, .like.on:hover:not(:disabled) { color: var(--acc); }
    svg { width: 22px; height: 22px; overflow: visible; }
    .star { fill: transparent; stroke: currentColor; stroke-width: 1.6; stroke-linejoin: round; transform-origin: 12px 12px; transition: fill 0.25s var(--ease); }
    .on .star { fill: currentColor; }
    .pop.on .star { animation: bounce 0.45s cubic-bezier(0.3, 1.6, 0.5, 1); }
    .spark { fill: var(--acc); opacity: 0; transform-origin: 12px 12px; }
    .pop.on .spark { animation: spark 0.6s cubic-bezier(0.2, 0.7, 0.3, 1); }
    @keyframes bounce { 0% { scale: 0.6; } 60% { scale: 1.2; } 100% { scale: 1; } }
    /* rotate puis translateY : chaque losange part dans l'axe de sa branche. */
    @keyframes spark {
      0% { opacity: 1; transform: rotate(var(--a)) translateY(6px) scale(0.6); }
      100% { opacity: 0; transform: rotate(var(--a)) translateY(-3px) scale(1); }
    }
    @media (prefers-reduced-motion: reduce) { .star, .spark { animation: none !important; transition: none; } }
  `,
})
export class LikeButtonComponent {
  private readonly likes = inject(LikeService);

  readonly trackId = input.required<string>();
  readonly title = input('');
  readonly liked = computed(() => this.likes.liked().has(this.trackId()));
  readonly pop = signal(false);

  readonly star = khatamPath(12, 12, 8.5);
  /** Une étincelle dans l'axe de chaque branche. */
  readonly sparks = [0, 45, 90, 135, 180, 225, 270, 315];

  private timer = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  toggle(): void {
    const liked = this.likes.toggle(this.trackId());
    console.debug('[Like]', liked ? 'Aimée' : 'Plus aimée', this.trackId());
    clearTimeout(this.timer);
    this.pop.set(liked);
    if (liked) this.timer = window.setTimeout(() => this.pop.set(false), BURST_MS);
  }
}
