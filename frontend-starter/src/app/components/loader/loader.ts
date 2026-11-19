import { Component, input } from '@angular/core';
import { KhatamComponent } from '../khatam/khatam';

/** Indicateur de chargement : une étoile de zellige qui tourne. Le texte reste lu par les lecteurs d'écran. */
@Component({
  selector: 'app-loader',
  imports: [KhatamComponent],
  host: { role: 'status', 'aria-live': 'polite' },
  template: `
    <app-khatam class="spin" />
    <span class="label">{{ label() }}</span>
  `,
  styles: `
    :host { display: flex; justify-content: center; padding: 2.4rem 0; color: var(--accent); }
    .spin { width: 40px; height: 40px; animation: spin 2.4s linear infinite; }
    @keyframes spin { to { rotate: 1turn; } }
    .label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  `,
})
export class LoaderComponent {
  readonly label = input('Chargement…');
}
