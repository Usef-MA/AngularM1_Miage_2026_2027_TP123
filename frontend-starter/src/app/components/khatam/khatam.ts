import { Component } from '@angular/core';

/**
 * Étoile à 8 branches des zelliges (le « khatam ») en simple trait :
 * deux carrés tournés de 45°, un cercle et une petite étoile au centre.
 * Elle prend la couleur du texte (currentColor) et la taille de son parent.
 * Utilisée en filigrane, pour le chargement et dans les listes vides.
 */
@Component({
  selector: 'app-khatam',
  template: `
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">
        <rect x="-33" y="-33" width="66" height="66" />
        <rect x="-33" y="-33" width="66" height="66" transform="rotate(45)" />
        <circle r="17" />
        <rect x="-12" y="-12" width="24" height="24" transform="rotate(22.5)" />
        <rect x="-12" y="-12" width="24" height="24" transform="rotate(67.5)" />
      </g>
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: 100%; }
  `,
})
export class KhatamComponent {}
