import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, firstValueFrom, map, of, Subscription, switchMap, tap } from 'rxjs';
import { UserResult } from '../../shared/models/social.model';
import { PublicTrack, Track } from '../../shared/models/track.model';
import { AuthService } from '../../shared/services/auth.service';
import { SocialService } from '../../shared/services/social.service';
import { TrackService } from '../../shared/services/track.service';
import { PEOPLE_MIN_LENGTH, relationLabel, searchMine } from '../../shared/utils/search';
import { GridItem, TrackGridComponent } from '../track-grid/track-grid';
import { LoaderComponent } from '../loader/loader';

/** Délai entre la dernière touche tapée et la recherche. */
export const SEARCH_DEBOUNCE_MS = 300;
/** Pistes publiques par page. */
export const PUBLIC_LIMIT = 12;
/** Pages de 20 de mes pistes relues pour chercher dedans (largement assez pour ce TP). */
const MAX_OWN_PAGES = 10;

/**
 * Recherche unique (architecture A1, exigences « Search files » et « un
 * fichier public peut être cherché et trouvé par tous ») :
 * - champ vide : **Récemment ajouté**, toutes les pistes publiques des plus
 *   récentes aux plus anciennes (exigence « fichiers récemment ajoutés ») ;
 * - avec un texte : trois groupes au même endroit, **Tes pistes** (cherchées
 *   dans le navigateur, sans accents), **Pistes publiques** (GET
 *   /api/tracks/public?q=) et **Gens** (GET /api/users/search).
 * Le texte est dans l'adresse (`/recherche?q=fes`) : on peut la partager, et
 * la barre du haut y envoie.
 */
@Component({
  imports: [ReactiveFormsModule, TrackGridComponent, LoaderComponent, RouterLink],
  providers: [DatePipe],
  templateUrl: './search-page.html',
  styleUrl: './search-page.css',
})
export class SearchPageComponent {
  private readonly tracks = inject(TrackService);
  private readonly social = inject(SocialService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly date = inject(DatePipe);

  readonly search = new FormControl('', { nonNullable: true });
  /** Texte recherché (celui de l'adresse). */
  readonly query = signal('');

  // Pistes publiques (récemment ajoutées ou résultats).
  readonly publicTracks = signal<PublicTrack[]>([]);
  readonly page = signal(1);
  readonly pages = signal(1);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly hasMore = computed(() => this.page() < this.pages());

  // Ma bibliothèque (mes pistes + celles partagées avec moi), relue une fois, filtrée dans le navigateur.
  private readonly mine = signal<(Track & { ownerName?: string })[]>([]);
  readonly myResults = computed(() => (this.query() ? searchMine(this.mine(), this.query()) : []));

  // Gens.
  readonly people = signal<UserResult[]>([]);
  readonly busyId = signal<string | undefined>(undefined);
  readonly relation = relationLabel;
  readonly peopleMin = PEOPLE_MIN_LENGTH;

  /** Pendant une recherche, une piste déjà montrée dans ma bibliothèque n'est pas répétée dans les publiques. */
  private readonly shownInLibrary = computed(() => new Set(this.myResults().map((track) => track.id)));
  readonly publicItems = computed<GridItem[]>(() =>
    this.publicTracks()
      .filter((track) => !this.shownInLibrary().has(track.id))
      .map((track) => ({ track, subtitle: `${this.owner(track)} · ${this.date.transform(track.createdAt, 'd MMM')}` })),
  );
  /** Nombre de pistes publiques trouvées, sans celles déjà montrées dans ma bibliothèque. */
  readonly publicCount = computed(() => this.total() - (this.publicTracks().length - this.publicItems().length));
  readonly myItems = computed<GridItem[]>(() =>
    this.myResults().map((track) => ({
      track,
      subtitle: `${track.ownerName ? `Partagée par ${track.ownerName}` : track.isPublic ? 'Publique' : 'Privée'} · ${this.date.transform(track.createdAt, 'd MMM')}`,
    })),
  );
  readonly nothing = computed(
    () => !!this.query() && !this.loading() && !this.publicTracks().length && !this.myResults().length && !this.people().length,
  );

  private more$?: Subscription;

  constructor() {
    const destroyRef = inject(DestroyRef);
    void this.loadMine();

    // Ce qu'on tape va dans l'adresse (sans empiler l'historique)…
    this.search.valueChanges
      .pipe(map((text) => text.trim()), debounceTime(SEARCH_DEBOUNCE_MS), distinctUntilChanged(), takeUntilDestroyed(destroyRef))
      .subscribe((q) => void this.router.navigate([], { relativeTo: this.route, queryParams: { q: q || null }, replaceUrl: true }));

    // …et l'adresse décide de la recherche (barre du haut, lien partagé, retour arrière).
    const query$ = this.route.queryParamMap.pipe(
      map((params) => (params.get('q') ?? '').trim()),
      distinctUntilChanged(),
      tap((q) => {
        this.query.set(q);
        if (this.search.value.trim() !== q) this.search.setValue(q, { emitEvent: false });
        this.more$?.unsubscribe();
        this.loading.set(true);
        this.error.set('');
      }),
    );

    // switchMap : une nouvelle recherche annule la précédente (une réponse lente n'écrase rien).
    query$
      .pipe(
        switchMap((q) =>
          this.tracks.discover(q, 1, PUBLIC_LIMIT).pipe(
            catchError((error: HttpErrorResponse) => {
              console.error('[Recherche] Pistes publiques indisponibles', error);
              this.error.set(error.error?.message ?? 'Impossible de charger les pistes publiques.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((response) => {
        this.loading.set(false);
        if (!response) return this.publicTracks.set([]);
        console.debug('[Recherche] Pistes publiques', response.items.length, 'sur', response.total);
        this.publicTracks.set(response.items);
        this.page.set(response.page);
        this.pages.set(response.pages);
        this.total.set(response.total);
      });

    this.route.queryParamMap
      .pipe(
        map((params) => (params.get('q') ?? '').trim()),
        distinctUntilChanged(),
        switchMap((q) =>
          q.length < PEOPLE_MIN_LENGTH
            ? of([])
            : this.social.searchUsers(q).pipe(
                catchError((error: HttpErrorResponse) => {
                  console.error('[Recherche] Gens indisponibles', error);
                  return of([]);
                }),
              ),
        ),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((people) => this.people.set(people));
  }

  /** « Afficher plus » : ajoute la page suivante des pistes publiques. */
  more(): void {
    if (this.loading() || !this.hasMore()) return;
    this.loading.set(true);
    this.more$ = this.tracks.discover(this.query(), this.page() + 1, PUBLIC_LIMIT).subscribe({
      next: (response) => {
        this.publicTracks.update((list) => [...list, ...response.items]);
        this.page.set(response.page);
        this.pages.set(response.pages);
        this.total.set(response.total);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        console.error('[Recherche] Page suivante impossible', error);
        this.error.set(error.error?.message ?? 'Impossible de charger la suite.');
        this.loading.set(false);
      },
    });
  }

  clear(): void {
    this.search.setValue('');
  }

  /** Inviter quelqu'un, ou accepter son invitation, directement depuis les résultats. */
  join(user: UserResult): void {
    if (this.busyId()) return;
    this.busyId.set(user.id);
    const request = user.status === 'incoming' && user.requestId ? this.social.accept(user.requestId) : this.social.invite(user.id);
    request.subscribe({
      next: (result) => {
        const status: UserResult['status'] = result.status === 'accepted' ? 'friend' : 'outgoing';
        console.log('[Recherche] Relation avec', user.name, '→', status);
        this.people.update((list) => list.map((p) => (p.id === user.id ? { ...p, status } : p)));
        this.busyId.set(undefined);
      },
      error: (error: HttpErrorResponse) => {
        console.error('[Recherche] Invitation impossible', error);
        this.error.set(error.error?.message ?? 'Invitation impossible, réessaie.');
        this.busyId.set(undefined);
      },
    });
  }

  /** « Toi » pour mes propres pistes, sinon le nom du propriétaire. */
  owner(track: PublicTrack): string {
    return track.ownerId === this.auth.currentUser()?.id ? 'Toi' : track.ownerName;
  }

  /**
   * Relit ma bibliothèque (mes pistes et celles partagées avec moi, pages de
   * 20) pour chercher dedans sans nouvelle route API, et sans tenir compte des
   * accents : « fes » trouve « Nuit à Fès », même privée.
   */
  private async loadMine(): Promise<void> {
    const readAll = async <T>(read: (page: number) => Promise<{ items: T[]; pages: number }>): Promise<T[]> => {
      const all: T[] = [];
      for (let page = 1; page <= MAX_OWN_PAGES; page++) {
        const response = await read(page);
        all.push(...response.items);
        if (page >= response.pages) break;
      }
      return all;
    };
    const [mine, shared] = await Promise.allSettled([
      readAll((page) => firstValueFrom(this.tracks.list(page, 20))),
      readAll((page) => firstValueFrom(this.social.sharedWithMe(page, 20))),
    ]);
    if (mine.status === 'rejected') console.error('[Recherche] Mes pistes indisponibles', mine.reason);
    if (shared.status === 'rejected') console.error('[Recherche] Pistes partagées indisponibles', shared.reason);
    this.mine.set([...(mine.status === 'fulfilled' ? mine.value : []), ...(shared.status === 'fulfilled' ? shared.value : [])]);
  }
}
