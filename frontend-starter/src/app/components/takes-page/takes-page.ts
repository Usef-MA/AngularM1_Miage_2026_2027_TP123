import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Track } from '../../shared/models/track.model';
import { TrackService } from '../../shared/services/track.service';
import { SocialService } from '../../shared/services/social.service';
import { LikeService } from '../../shared/services/like.service';
import { takesWithOrigin } from '../../shared/utils/library';
import { GridItem, TrackGridComponent } from '../track-grid/track-grid';
import { LanternComponent } from '../lantern/lantern';
import { LoaderComponent } from '../loader/loader';

/** Nombre maximal de pages de 20 pistes relues (largement assez pour ce TP). */
const MAX_PAGES = 10;

/**
 * Bibliothèque > Mes prises : les pistes enregistrées par-dessus une autre
 * (Mission 7, champ `basedOn`). L'API n'a pas de filtre « prises » : on relit
 * mes pistes et on garde celles qui ont une piste d'origine. Le titre de
 * l'origine est cherché dans mes pistes, les partagées et les aimées.
 */
@Component({
  imports: [TrackGridComponent, LoaderComponent, LanternComponent],
  template: `
    <header class="lib-head">
      <h1>Mes prises</h1>
      <p>Ce que tu as enregistré par-dessus une piste, au micro du Studio.</p>
    </header>
    @if (loading()) {
      <app-loader label="Chargement de tes prises…" />
    } @else if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    } @else if (items().length) {
      <app-track-grid [items]="items()" label="Mes prises" />
    } @else {
      <div class="lib-empty">
        <app-lantern />
        <span class="darija">Yallah, ta première ?</span>
        <strong>Pas encore de prise</strong>
        <span>Va dans Studio › Record, choisis une instru et appuie sur ● Enregistrer : ta prise se range ici.</span>
      </div>
    }
  `,
})
export class TakesPageComponent {
  private readonly trackService = inject(TrackService);
  private readonly social = inject(SocialService);
  private readonly likes = inject(LikeService);
  private readonly mine = signal<Track[]>([]);
  private readonly known = signal<Track[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly items = computed<GridItem[]>(() =>
    takesWithOrigin(this.mine(), this.known()).map(({ track, origin }) => ({
      track,
      subtitle: origin ? `Sur « ${origin} »` : 'Sur une piste qui n’est plus disponible',
    })),
  );

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const mine: Track[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const response = await firstValueFrom(this.trackService.list(page, 20));
        mine.push(...response.items);
        if (page >= response.pages) break;
      }
      this.mine.set(mine);
      // Origines possibles ailleurs que dans mes pistes : partagées avec moi ou aimées (publiques).
      const [shared, liked] = await Promise.all([
        firstValueFrom(this.social.sharedWithMe(1, 20)).catch(() => ({ items: [] as Track[] })),
        firstValueFrom(this.likes.likedTracks(1, 20)).catch(() => ({ items: [] as Track[] })),
      ]);
      this.known.set([...shared.items, ...liked.items]);
      console.debug('[Mes prises]', this.items().length, 'prise(s)');
    } catch (error) {
      console.error('[Mes prises] Lecture impossible', error);
      this.error.set('Impossible de charger tes prises.');
    } finally {
      this.loading.set(false);
    }
  }
}
