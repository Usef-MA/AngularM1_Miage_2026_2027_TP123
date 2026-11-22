import { Component, input } from '@angular/core';

/** Formes de l'icône (M1) : deux chemins de 4 points, qui passent du triangle aux deux barres. */
export const PLAY_PATHS = ['M8 5L8 19L13.5 15.5L13.5 8.5Z', 'M13.5 8.5L13.5 15.5L19 12L19 12Z'] as const;
export const PAUSE_PATHS = ['M6.5 5L6.5 19L10.5 19L10.5 5Z', 'M13.5 5L13.5 19L17.5 19L17.5 5Z'] as const;

/**
 * Icône lecture / pause (micro-interaction M1) : le triangle se transforme en
 * deux barres. Le bouton qui la contient garde son aria-label (Lecture / Pause).
 */
@Component({
  selector: 'app-play-icon',
  host: { 'aria-hidden': 'true', '[class.playing]': 'playing()' },
  template: `
    <svg viewBox="0 0 24 24">
      <path class="a" [attr.d]="playing() ? pause[0] : play[0]" />
      <path class="b" [attr.d]="playing() ? pause[1] : play[1]" />
    </svg>
  `,
  styles: `
    :host { display: inline-grid; place-items: center; }
    svg { width: 100%; height: 100%; display: block; }
    path { fill: currentColor; stroke: none; transition: d 0.28s cubic-bezier(0.4, 0, 0.2, 1); }
    /* La propriété CSS d l'emporte sur l'attribut : c'est elle qui s'anime. */
    .a { d: path("M8 5L8 19L13.5 15.5L13.5 8.5Z"); }
    .b { d: path("M13.5 8.5L13.5 15.5L19 12L19 12Z"); }
    :host(.playing) .a { d: path("M6.5 5L6.5 19L10.5 19L10.5 5Z"); }
    :host(.playing) .b { d: path("M13.5 5L13.5 19L17.5 19L17.5 5Z"); }
    @media (prefers-reduced-motion: reduce) { path { transition: none; } }
  `,
})
export class PlayIconComponent {
  readonly playing = input(false);
  readonly play = PLAY_PATHS;
  readonly pause = PAUSE_PATHS;
}
