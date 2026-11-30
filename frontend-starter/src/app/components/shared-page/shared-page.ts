import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PublicTrack } from '../../shared/models/track.model';
import { SocialService } from '../../shared/services/social.service';
import { appendUnique } from '../../shared/utils/library';
import { GridItem, TrackGridComponent } from '../track-grid/track-grid';
import { LanternComponent } from '../lantern/lantern';
import { LoaderComponent } from '../loader/loader';

/** Bibliothèque > Partagées avec moi : pistes privées que tes amis t'ont partagées (exigence du TP). */
@Component({
  imports: [TrackGridComponent, LoaderComponent, LanternComponent],
  providers: [DatePipe],
  template: `
    <header class="lib-head">
      <h1>Partagées avec moi</h1>
      <p>Les pistes privées que ta halqa a choisi de te faire écouter.</p>
    </header>
    @if (loading() && !items().length) {
      <app-loader label="Chargement des pistes partagées…" />
    } @else if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    } @else if (items().length) {
      <app-track-grid [items]="items()" label="Pistes partagées avec moi" />
      @if (page() < pages()) {
        <div class="lib-more"><button type="button" class="secondary" (click)="more()" [disabled]="loading()">Voir plus</button></div>
      }
    } @else {
      <div class="lib-empty">
        <app-lantern />
        <span class="darija">Mazal walou…</span>
        <strong>Rien de partagé pour l’instant</strong>
        <span>Quand quelqu’un de ta halqa partage une piste privée avec toi, elle apparaît ici.</span>
      </div>
    }
  `,
})
export class SharedPageComponent {
  private readonly social = inject(SocialService);
  private readonly date = inject(DatePipe);
  private readonly tracks = signal<PublicTrack[]>([]);
  readonly page = signal(0);
  readonly pages = signal(1);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly items = computed<GridItem[]>(() =>
    this.tracks().map((track) => ({ track, subtitle: `${track.ownerName} · ${this.date.transform(track.createdAt, 'd MMM')}` })),
  );

  constructor() {
    this.more();
  }

  more(): void {
    this.loading.set(true);
    this.error.set('');
    this.social.sharedWithMe(this.page() + 1, 20).subscribe({
      next: (response) => {
        console.debug('[Partagées] Page', response.page, 'sur', response.pages);
        this.tracks.update((list) => appendUnique(list, response.items));
        this.page.set(response.page);
        this.pages.set(response.pages);
        this.loading.set(false);
      },
      error: (error) => {
        console.error('[Partagées] Lecture impossible', error);
        this.error.set('Impossible de charger les pistes partagées.');
        this.loading.set(false);
      },
    });
  }
}
