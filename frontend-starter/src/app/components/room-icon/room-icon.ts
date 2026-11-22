import { Component, input } from '@angular/core';
import { IconKey } from '../../shared/navigation';

/**
 * Icônes des pièces (cahier v3) : une arche pour l'Accueil, des tranches de
 * livres pour la Bibliothèque, un micro pour le Studio, un cercle de gens
 * pour la Halqa, une loupe pour la recherche. Trait seul, couleur du texte.
 */
@Component({
  selector: 'app-room-icon',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      @switch (icon()) {
        @case ('accueil') {
          <path d="M5 20V11.5A7 7 0 0 1 19 11.5V20Z" /><path d="M10 20v-5a2 2 0 0 1 4 0v5" />
        }
        @case ('bibliotheque') {
          <path d="M5 4v16M9 4v16M13.5 4.5l5 15" />
        }
        @case ('studio') {
          <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M6 11a6 6 0 0 0 12 0M12 17v4" />
        }
        @case ('halqa') {
          <circle cx="12" cy="12" r="2.2" /><circle cx="12" cy="4.5" r="1.3" /><circle cx="18.5" cy="8.3" r="1.3" />
          <circle cx="18.5" cy="15.7" r="1.3" /><circle cx="12" cy="19.5" r="1.3" /><circle cx="5.5" cy="15.7" r="1.3" />
          <circle cx="5.5" cy="8.3" r="1.3" />
        }
        @case ('recherche') {
          <circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" />
        }
      }
    </svg>
  `,
  styles: `
    :host { display: inline-flex; flex: none; }
    svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  `,
})
export class RoomIconComponent {
  readonly icon = input.required<IconKey>();
}
