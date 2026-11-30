import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MUSIC_CREDITS } from '../../shared/models/music-credits';
import { FeedItem } from '../../shared/models/social.model';
import { PublicTrack, Track } from '../../shared/models/track.model';
import { AuthService } from '../../shared/services/auth.service';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { SocialService } from '../../shared/services/social.service';
import { TrackService } from '../../shared/services/track.service';
import { firstName, greetingFor } from '../../shared/utils/greeting';
import { instruLine, pickInstrus } from '../../shared/utils/instrus';
import { resumeLine } from '../../shared/utils/resume';
import { morphFrom } from '../../shared/utils/transition';
import { momentWord, skyHour } from '../../shared/utils/sky';
import { CoverComponent } from '../cover/cover';
import { MedinaSkyComponent } from '../medina-sky/medina-sky';
import { FeedListComponent } from '../feed-list/feed-list';
import { PlayIconComponent } from '../play-icon/play-icon';
import { GridItem, TrackGridComponent } from '../track-grid/track-grid';

/** Pistes de la rangée « Récemment ajouté ». */
export const RECENT_COUNT = 8;
/** Lignes des deux colonnes (activité, instrus). */
export const SIDE_COUNT = 3;

/**
 * Accueil, version H1 « Reprendre et découvrir » (cahier v3) : la page qui
 * s'ouvre après la connexion.
 * 1. Salutation selon l'heure (darija ou amazigh).
 * 2. Grande carte « Reprendre » : la dernière piste, là où on s'est arrêté.
 * 3. « Récemment ajouté » (exigence du TP), « Tout voir » ouvre la Recherche
 *    avec toutes les pistes publiques des plus récentes aux plus anciennes.
 * 4. Deux colonnes : ce qui se passe dans ta halqa, et des instrus prêtes
 *    pour le Studio.
 * 5. Crédits des musiques libres (licences Creative Commons).
 */
@Component({
  imports: [RouterLink, CoverComponent, FeedListComponent, PlayIconComponent, TrackGridComponent, MedinaSkyComponent],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
})
export class HomePageComponent {
  private readonly tracks = inject(TrackService);
  private readonly social = inject(SocialService);
  private readonly auth = inject(AuthService);
  private readonly engine = inject(AudioEngineService);
  readonly playback = inject(PlaybackService);
  /** La pochette cliquée « vole » jusqu'à la session studio. */
  readonly morph = morphFrom;

  /** Heure du ciel (l'heure réelle, ou ?heure=6 pour montrer l'aube en démo). */
  readonly hour = skyHour(location.search, new Date());
  readonly greeting = greetingFor(this.hour);
  readonly moment = momentWord(this.hour);
  readonly name = computed(() => firstName(this.auth.currentUser()?.name));

  readonly last = this.playback.lastPlayed;
  readonly lastLine = computed(() => {
    const last = this.last();
    return last ? resumeLine(last) : '';
  });
  /** La carte joue-t-elle en ce moment ? (icône pause) */
  readonly lastPlaying = computed(() => {
    const last = this.last();
    return !!last && this.playback.isCurrent(last.id) && this.engine.playing();
  });

  readonly recent = signal<PublicTrack[]>([]);
  readonly recentLoaded = signal(false);
  readonly feed = signal<FeedItem[]>([]);
  private readonly pool = signal<(Track & { ownerName?: string })[]>([]);

  readonly recentItems = computed<GridItem[]>(() =>
    this.recent().map((track) => ({ track, subtitle: track.ownerId === this.auth.currentUser()?.id ? 'Toi' : track.ownerName })),
  );
  readonly instrus = computed(() => pickInstrus(this.pool(), this.auth.currentUser()?.id, SIDE_COUNT));
  readonly instruLine = instruLine;

  readonly credits = MUSIC_CREDITS;

  constructor() {
    void this.load();
  }

  /** Quatre lectures indépendantes : si l'une échoue, le reste de l'accueil s'affiche quand même. */
  async load(): Promise<void> {
    const [recent, feed, mine, shared] = await Promise.allSettled([
      firstValueFrom(this.tracks.discover('', 1, 20)),
      firstValueFrom(this.social.feed(SIDE_COUNT)),
      firstValueFrom(this.tracks.list(1, 20)),
      firstValueFrom(this.social.sharedWithMe(1, 20)),
    ]);
    for (const [label, result] of [['récentes', recent], ['activité', feed], ['mes pistes', mine], ['partagées', shared]] as const) {
      if (result.status === 'rejected') console.error(`[Accueil] Lecture impossible (${label})`, result.reason);
    }
    const publicItems = recent.status === 'fulfilled' ? recent.value.items : [];
    this.recent.set(publicItems.slice(0, RECENT_COUNT));
    this.recentLoaded.set(true);
    this.feed.set(feed.status === 'fulfilled' ? feed.value : []);
    this.pool.set([
      ...(shared.status === 'fulfilled' ? shared.value.items : []),
      ...publicItems,
      ...(mine.status === 'fulfilled' ? mine.value.items : []),
    ]);
    console.debug('[Accueil]', this.recent().length, 'récentes,', this.feed().length, 'activités,', this.instrus().length, 'instrus');
  }

  resume(): void {
    const last = this.last();
    if (last) this.playback.resume(last);
  }
}
