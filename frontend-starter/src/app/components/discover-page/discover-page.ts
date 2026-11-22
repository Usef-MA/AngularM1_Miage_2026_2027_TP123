import { Component, computed, DestroyRef, inject, OnDestroy, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, map, Subscription } from 'rxjs';
import { PublicTrack } from '../../shared/models/track.model';
import { TrackService } from '../../shared/services/track.service';
import { AuthService } from '../../shared/services/auth.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { CoverComponent } from '../cover/cover';
import { KhatamComponent } from '../khatam/khatam';
import { LoaderComponent } from '../loader/loader';
import { ShineDirective } from '../../shared/directives/shine.directive';
import { firstName, greetingFor } from '../../shared/utils/greeting';
import { MUSIC_CREDITS } from '../../shared/models/music-credits';

/** Délai entre la dernière touche tapée et la requête de recherche. */
export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Mini-projet Mission 5 — page « Découvrir ».
 * Sans recherche : les pistes publiques récemment ajoutées.
 * Avec recherche : les pistes publiques dont le titre contient le texte.
 * Les résultats s'affichent en grille de pochettes ; « Afficher plus » ajoute
 * la page suivante à la suite.
 */
@Component({
  imports: [ReactiveFormsModule, DatePipe, CoverComponent, KhatamComponent, LoaderComponent, ShineDirective],
  templateUrl: './discover-page.html',
  styleUrl: './discover-page.css',
})
export class DiscoverPageComponent implements OnDestroy {
  private readonly service = inject(TrackService);
  private readonly auth = inject(AuthService);

  readonly limit = 12;
  readonly search = new FormControl('', { nonNullable: true });
  /** Texte réellement recherché (après le délai), affiché dans le titre. */
  readonly query = signal('');
  readonly tracks = signal<PublicTrack[]>([]);
  readonly page = signal(1);
  readonly pages = signal(1);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly hasMore = computed(() => this.page() < this.pages());

  /** Crédits des musiques libres (licences CC BY / BY-SA : citation obligatoire). */
  readonly credits = MUSIC_CREDITS;

  /** Salutation selon l'heure d'ouverture de la page (darija ou amazigh), avec le prénom. */
  readonly greeting = greetingFor(new Date().getHours());
  readonly name = computed(() => firstName(this.auth.currentUser()?.name));

  // Lecture : déléguée au service partagé (le lecteur est dans le cadre de l'application).
  readonly playback = inject(PlaybackService);
  readonly currentTrack = this.playback.current;
  readonly audioLoading = this.playback.loading;

  private request?: Subscription;

  constructor() {
    this.fetch('', 1);
    // Recherche « au fil de la frappe » : on attend une courte pause et on
    // ignore un texte identique au précédent (ex. espace ajouté puis retiré).
    this.search.valueChanges
      .pipe(
        map((text) => text.trim()),
        debounceTime(SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((text) => this.fetch(text, 1));
  }

  /** Charge une page. Page 1 : remplace la liste ; pages suivantes : ajoute à la suite. */
  fetch(query: string, page: number): void {
    // Une nouvelle recherche annule la précédente : une réponse lente ne peut
    // pas écraser un résultat plus récent.
    this.request?.unsubscribe();
    this.query.set(query);
    this.loading.set(true);
    this.error.set('');

    this.request = this.service.discover(query, page, this.limit).subscribe({
      next: (response) => {
        console.debug('[DiscoverPage] Pistes publiques', response.items.length, 'sur', response.total);
        this.tracks.update((list) => (page === 1 ? response.items : [...list, ...response.items]));
        this.page.set(response.page);
        this.pages.set(response.pages);
        this.total.set(response.total);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        console.error('[DiscoverPage] Chargement impossible', error);
        this.error.set(error.error?.message ?? 'Impossible de charger les pistes publiques.');
        this.loading.set(false);
      },
    });
  }

  more(): void {
    if (this.loading() || !this.hasMore()) return;
    this.fetch(this.query(), this.page() + 1);
  }

  clear(): void {
    this.search.setValue('');
  }

  /** « Vous » pour mes propres pistes, sinon le nom du propriétaire. */
  owner(track: PublicTrack): string {
    return track.ownerId === this.auth.currentUser()?.id ? 'Vous' : track.ownerName;
  }

  play(track: PublicTrack): void {
    this.playback.play(track);
  }

  isPlaying(track: PublicTrack): boolean {
    return this.playback.isPlaying(track.id);
  }

  ngOnDestroy(): void {
    this.request?.unsubscribe();
  }

}
