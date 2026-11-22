import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Room, roomByKey } from '../../shared/navigation';

/**
 * Une pièce de la maison (Bibliothèque, Studio, Halqa) : une rangée
 * d'onglets en haut, puis la sous-page choisie. Sur téléphone, il n'y a pas
 * de barre latérale : ces onglets sont le seul moyen de changer de sous-page.
 * La pièce vient des données de la route (`data: { room: 'studio' }`).
 */
@Component({
  selector: 'app-section',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <nav class="tabs" [attr.aria-label]="room.label">
      @for (tab of room.tabs; track tab.path) {
        <a #link [routerLink]="tab.path" routerLinkActive="on" ariaCurrentWhenActive="page" (isActiveChange)="$event && reveal(link)">{{ tab.label }}</a>
      }
    </nav>
    <router-outlet />
  `,
  styles: `
    :host { display: block; }
    .tabs { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0 0 1.6rem; }
    .tabs a {
      padding: 0.42rem 0.95rem;
      font-size: 0.88rem;
      font-weight: 500;
      color: var(--text);
      background: var(--fill);
      border-radius: 999px;
      transition: background-color 0.25s var(--ease), color 0.25s var(--ease);
    }
    .tabs a:hover { text-decoration: none; background: var(--fill-strong); }
    /* Onglet actif : petite arche (même forme que le contrôle d'apparence). */
    .tabs a.on { color: var(--on-acc); background: var(--acc); border-radius: 999px 999px 6px 6px; }
    .tabs a:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
    /* Téléphone : une seule rangée qui défile de côté, sans barre visible. */
    @media (max-width: 820px) {
      .tabs { flex-wrap: nowrap; overflow-x: auto; margin: 0 -1rem 1.4rem; padding: 0 1rem; scroll-padding-inline: 1rem; scrollbar-width: none; }
      .tabs::-webkit-scrollbar { display: none; }
      .tabs a { flex: none; white-space: nowrap; }
    }
    @media (prefers-reduced-motion: reduce) { .tabs a { transition: none; } }
  `,
})
export class SectionComponent {
  /** Téléphone : la rangée défile de côté, l'onglet actif doit rester visible. */
  reveal(link: HTMLElement): void {
    link.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  readonly room: Room = roomByKey(inject(ActivatedRoute).snapshot.data['room']) ?? { key: 'accueil', label: '', short: '', showTabsInSidebar: false, tabs: [] };
}
