import { Component, computed, inject, signal } from '@angular/core';
import { LikedTrack } from '../../shared/models/track.model';
import { LikeService } from '../../shared/services/like.service';
import { appendUnique, stillLiked } from '../../shared/utils/library';
import { GridItem, TrackGridComponent } from '../track-grid/track-grid';
import { LanternComponent } from '../lantern/lantern';
import { LoaderComponent } from '../loader/loader';

/** Bibliothèque > Aimées : les pistes étoilées, enregistrées dans le compte (GET /api/likes). */
@Component({
  imports: [TrackGridComponent, LoaderComponent, LanternComponent],
  template: `
    <header class="lib-head">
      <h1>Aimées</h1>
      <p>Les pistes que tu as étoilées, les plus récentes d’abord.</p>
    </header>
    @if (loading() && !items().length) {
      <app-loader label="Chargement des pistes aimées…" />
    } @else if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    } @else if (items().length) {
      <app-track-grid [items]="items()" label="Pistes aimées" />
      @if (page() < pages()) {
        <div class="lib-more"><button type="button" class="secondary" (click)="more()" [disabled]="loading()">Voir plus</button></div>
      }
    } @else {
      <div class="lib-empty">
        <app-lantern />
        <span class="darija">Mazal walou…</span>
        <strong>Aucune piste aimée pour l’instant</strong>
        <span>Touche l’étoile du lecteur ou d’une pochette : la piste se range ici, dans ton compte.</span>
      </div>
    }
  `,
})
export class LikedPageComponent {
  private readonly likes = inject(LikeService);
  private readonly tracks = signal<LikedTrack[]>([]);
  readonly page = signal(0);
  readonly pages = signal(1);
  readonly loading = signal(false);
  readonly error = signal('');

  /** Une piste qu'on « désaime » ici disparaît tout de suite. */
  readonly items = computed<GridItem[]>(() =>
    stillLiked(this.tracks(), this.likes.liked(), this.likes.loaded()).map((track) => ({
      track,
      subtitle: [track.ownerName, track.bpm ? `${track.bpm} BPM` : ''].filter(Boolean).join(' · '),
    })),
  );

  constructor() {
    this.more();
  }

  more(): void {
    this.loading.set(true);
    this.error.set('');
    this.likes.likedTracks(this.page() + 1, 20).subscribe({
      next: (response) => {
        console.debug('[Aimées] Page', response.page, 'sur', response.pages);
        this.tracks.update((list) => appendUnique(list, response.items));
        this.page.set(response.page);
        this.pages.set(response.pages);
        this.loading.set(false);
      },
      error: (error) => {
        console.error('[Aimées] Lecture impossible', error);
        this.error.set('Impossible de charger les pistes aimées.');
        this.loading.set(false);
      },
    });
  }
}
