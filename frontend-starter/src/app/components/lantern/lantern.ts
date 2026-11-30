import { Component } from '@angular/core';

/**
 * Petite lanterne marocaine (fanous) en simple trait, pour les listes vides :
 * un dôme, un corps à fenêtre en arc, une lueur safran. Elle se balance
 * doucement (sauf si l'utilisateur préfère réduire les animations).
 */
@Component({
  selector: 'app-lantern',
  template: `
    <svg viewBox="0 0 60 100" aria-hidden="true">
      <circle class="glow" cx="30" cy="48" r="26" />
      <g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
        <circle cx="30" cy="6" r="3.5" />
        <path d="M30 9.5V12M21 20l9-8 9 8z" />
        <path d="M18 20h24v5H18zM17 25h26l-4 44H21z" />
        <path d="M25 63V43a5 5 0 0 1 10 0v20" />
        <path d="M30 31v4M20 69h20v5H20zM24 74l6 9 6-9" />
      </g>
    </svg>
  `,
  styles: `
    :host { display: block; width: 56px; height: 94px; color: var(--muted); }
    svg { display: block; width: 100%; height: 100%; overflow: visible; transform-origin: 30px 2px; animation: swing 4s ease-in-out infinite alternate; }
    .glow { fill: var(--safran); opacity: 0.16; }
    @keyframes swing { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }
    @media (prefers-reduced-motion: reduce) { svg { animation: none; } }
  `,
})
export class LanternComponent {}
