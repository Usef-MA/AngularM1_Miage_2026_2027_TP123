import { Component, input } from '@angular/core';
import { LogoMarkComponent } from '../logo-mark/logo-mark';

/**
 * Présentation horizontale du logo : icône, puis « Dar Sout » et دار الصوت.
 * - normale : icône d'app brique, nom en couleur du texte, arabe en accent ;
 * - inversée : bloc brique, icône sans fond, textes clairs (connexion, chargement).
 */
@Component({
  selector: 'app-lockup',
  imports: [LogoMarkComponent],
  host: { '[class.inverted]': 'inverted()', '[style.--s.px]': 'size()' },
  template: `
    <app-logo-mark [size]="size() * 1.45" [variant]="inverted() ? 'tinted' : 'filled'" [animated]="animated()" />
    <span class="words">
      <span class="name">Dar Sout</span>
      <span class="ar" lang="ar" dir="rtl">دار الصوت</span>
    </span>
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: calc(var(--s) * 0.45); color: var(--ink); }
    :host(.inverted) { --logo-bg: var(--acc); padding: calc(var(--s) * 0.6) calc(var(--s) * 0.9) calc(var(--s) * 0.6) calc(var(--s) * 0.6); color: var(--on-acc); background: var(--acc); border-radius: calc(var(--s) * 0.7); }
    .words { display: grid; text-align: left; line-height: 1; }
    .name { font-family: var(--font-display); font-size: var(--s); font-weight: 700; letter-spacing: -0.035em; }
    .ar { margin-top: calc(var(--s) * 0.12); font-family: var(--font-ar); font-size: calc(var(--s) * 0.62); color: var(--acc); }
    :host(.inverted) .ar { color: var(--on-acc); opacity: 0.85; }
  `,
})
export class LockupComponent {
  /** Taille du nom « Dar Sout », en pixels. */
  readonly size = input(30);
  readonly inverted = input(false);
  readonly animated = input(false);
}
