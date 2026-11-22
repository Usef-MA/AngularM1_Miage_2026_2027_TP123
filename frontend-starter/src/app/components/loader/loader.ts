import { Component, input } from '@angular/core';
import { LogoMarkComponent } from '../logo-mark/logo-mark';

/**
 * Indicateur de chargement : le logo Bab Agnaou animé (ses barres suivent la
 * musique si elle joue, sinon respirent). Le texte reste lu par les lecteurs d'écran.
 */
@Component({
  selector: 'app-loader',
  imports: [LogoMarkComponent],
  host: { role: 'status', 'aria-live': 'polite' },
  template: `
    <app-logo-mark variant="tinted" [size]="44" [animated]="true" />
    <span class="label">{{ label() }}</span>
  `,
  styles: `
    :host { display: flex; justify-content: center; padding: 2.4rem 0; color: var(--accent); --logo-bg: var(--bg); }
    .label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  `,
})
export class LoaderComponent {
  readonly label = input('Chargement…');
}
