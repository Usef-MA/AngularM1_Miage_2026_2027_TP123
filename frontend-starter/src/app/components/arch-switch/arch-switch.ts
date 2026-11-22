import { Component, input } from '@angular/core';

/**
 * Interrupteur à poignée en arche (micro-interaction M5), posé sur un
 * <button> : `<button appArchSwitch [checked]="…" (click)="…">`.
 * Le bouton devient role="switch" avec aria-checked ; le clic reste géré par le parent.
 */
@Component({
  selector: 'button[appArchSwitch]',
  host: {
    type: 'button',
    role: 'switch',
    class: 'arch-switch',
    '[attr.aria-checked]': 'checked()',
    '[class.on]': 'checked()',
  },
  template: `<span class="track" aria-hidden="true"><span class="handle"></span></span><ng-content />`,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.3rem; color: var(--muted); background: transparent; }
    :host(:hover:not(:disabled)) { background: var(--hover); }
    .track {
      position: relative;
      width: 38px;
      height: 22px;
      flex-shrink: 0;
      background: var(--fill-strong);
      border-radius: 11px 11px 5px 5px;
      transition: background-color 0.3s var(--ease);
    }
    .handle {
      position: absolute;
      top: 2px;
      left: 2px;
      width: 18px;
      height: 18px;
      background: var(--surf);
      border-radius: 11px 11px 3px 3px;
      box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);
      /* Un léger dépassement à l'arrivée : l'effet ressort. */
      transition: translate 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    :host(.on) { color: var(--acc); }
    :host(.on) .track { background: var(--acc); }
    :host(.on) .handle { translate: 16px 0; background: var(--on-acc); }
    @media (prefers-reduced-motion: reduce) { .track, .handle { transition: none; } }
  `,
})
export class ArchSwitchComponent {
  readonly checked = input(false);
}
