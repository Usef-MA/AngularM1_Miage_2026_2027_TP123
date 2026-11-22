import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/**
 * Page provisoire pendant la réorganisation : la route existe déjà (pour la
 * navigation et les tests), son contenu arrive à l'étape indiquée.
 * Ce composant disparaît quand toutes les pièces sont remplies.
 */
@Component({
  selector: 'app-soon',
  template: `
    <h1>{{ title }}</h1>
    <p class="muted">Cette sous-page arrive à l’étape {{ step }} de la réorganisation.</p>
  `,
})
export class SoonComponent {
  private readonly data = inject(ActivatedRoute).snapshot.data;
  readonly title: string = this.data['title'] ?? '';
  readonly step: number = this.data['step'] ?? 0;
}
