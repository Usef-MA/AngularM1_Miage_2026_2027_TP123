import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Track } from '../../shared/models/track.model';
import { AuthService } from '../../shared/services/auth.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { SocialService } from '../../shared/services/social.service';
import { TrackService } from '../../shared/services/track.service';
import { instruLine, pickInstrus } from '../../shared/utils/instrus';
import { CoverComponent } from '../cover/cover';
import { LoaderComponent } from '../loader/loader';

/**
 * Studio > Record, version simple (le vrai studio I1 aura son propre cahier) :
 * on choisit une instru parmi ses pistes, les pistes publiques et celles
 * partagées avec soi ; « Poser ma voix » la lance dans le lecteur et ouvre son
 * panneau « Enregistrer » (Mission 7 : micro, ampli virtuel, envoi de la prise
 * liée à l'instru par `basedOn`). La prise se range dans Bibliothèque > Mes prises.
 */
@Component({
  imports: [CoverComponent, LoaderComponent, RouterLink],
  templateUrl: './record-page.html',
  styleUrl: './record-page.css',
})
export class RecordPageComponent {
  private readonly trackService = inject(TrackService);
  private readonly social = inject(SocialService);
  private readonly auth = inject(AuthService);
  readonly playback = inject(PlaybackService);

  private readonly tracks = signal<(Track & { ownerName?: string })[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly instrus = computed(() => pickInstrus(this.tracks(), this.auth.currentUser()?.id, 24));
  readonly line = instruLine;

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    // Trois sources indépendantes : si l'une échoue, les autres restent utiles.
    const settled = await Promise.allSettled([
      firstValueFrom(this.trackService.list(1, 20)),
      firstValueFrom(this.trackService.discover('', 1, 20)),
      firstValueFrom(this.social.sharedWithMe(1, 20)),
    ]);
    const items = settled.flatMap((result) => (result.status === 'fulfilled' ? result.value.items : []));
    settled.filter((r) => r.status === 'rejected').forEach((r) => console.error('[Record] Source indisponible', (r as PromiseRejectedResult).reason));
    if (!items.length && settled.every((r) => r.status === 'rejected')) this.error.set('Impossible de charger les instrus.');
    this.tracks.set(items);
    this.loading.set(false);
    console.debug('[Record]', this.instrus().length, 'instru(s)');
  }

  /** Lance l'instru et ouvre le panneau d'enregistrement du lecteur. */
  record(track: Track): void {
    console.log('[Record] Poser ma voix sur', track.title);
    this.playback.record({ id: track.id, title: track.title, bpm: track.bpm ?? null, ownerId: track.ownerId });
  }
}
