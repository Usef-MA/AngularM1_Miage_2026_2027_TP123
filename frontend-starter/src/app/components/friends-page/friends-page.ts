import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
import { FeedItem, FriendsList, UserResult } from '../../shared/models/social.model';
import { PublicTrack } from '../../shared/models/track.model';
import { SocialService } from '../../shared/services/social.service';
import { AuthService } from '../../shared/services/auth.service';
import { circleSeats, friendStats, personColor, statsLine } from '../../shared/utils/halqa';

/**
 * Halqa > Tes gens (Mission 9, exigence du TP « inviter, ajouter, supprimer
 * des amis ») : rechercher et inviter quelqu'un, accepter / refuser les
 * demandes, et retirer quelqu'un de sa halqa (ce qui arrête les partages).
 * Depuis l'architecture A1, l'activité a son propre onglet (Halqa > Activité)
 * et les pistes partagées avec moi sont rangées dans la Bibliothèque.
 */
@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './friends-page.html',
  styleUrl: './friends-page.css',
})
export class FriendsPageComponent {
  private readonly social = inject(SocialService);
  private readonly snackBar = inject(MatSnackBar);

  readonly search = new FormControl('', { nonNullable: true });
  readonly results = signal<UserResult[]>([]);
  /** Texte réellement recherché : un signal, pour que la vue se mette à jour (application zoneless). */
  readonly query = signal('');
  readonly searching = signal(false);

  readonly lists = signal<FriendsList>({ friends: [], incoming: [], outgoing: [] });
  /** Rendu : de quoi expliquer la halqa (ce que chacun t'a partagé, sa dernière activité). */
  private readonly shared = signal<PublicTrack[]>([]);
  private readonly feed = signal<FeedItem[]>([]);
  private readonly auth = inject(AuthService);
  readonly me = computed(() => this.auth.currentUser()?.name ?? 'Toi');
  readonly stats = computed(() => friendStats(this.lists().friends, this.shared(), this.feed()));
  /** Le cercle : au plus 8 personnes autour de toi, plus une place libre « + » pour inviter. */
  readonly circle = computed(() => {
    const people = this.lists().friends.slice(0, 8);
    const seats = circleSeats(people.length + 1);
    return {
      people: people.map((p, i) => ({ ...p, seat: seats[i], color: personColor(p.name) })),
      invite: seats[people.length],
    };
  });
  readonly color = personColor;
  readonly busyId = signal<string | undefined>(undefined);
  readonly error = signal('');

  constructor() {
    this.refresh();
    this.search.valueChanges
      .pipe(map((t) => t.trim()), debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((q) => this.find(q));
  }

  /** Recharge la halqa et les demandes. */
  refresh(): void {
    this.error.set('');
    this.social.friends().subscribe({
      next: (lists) => this.lists.set(lists),
      error: (e: HttpErrorResponse) => this.fail('[FriendsPage] Amis indisponibles', e, 'Impossible de charger vos amis.'),
    });
    // Compléments facultatifs : si l'un échoue, la page reste utilisable.
    this.social.sharedWithMe(1, 100).subscribe({
      next: (page) => this.shared.set(page.items),
      error: (e) => console.warn('[FriendsPage] Pistes partagées indisponibles', e),
    });
    this.social.feed(100).subscribe({
      next: (items) => this.feed.set(items),
      error: (e) => console.warn('[FriendsPage] Activité indisponible', e),
    });
  }

  line(id: string): string {
    return statsLine(this.stats().get(id));
  }

  /** Place le champ de recherche en vue (bouton « + » du cercle). */
  focusSearch(): void {
    document.getElementById('friend-search')?.focus();
  }

  find(q: string): void {
    this.query.set(q);
    if (q.length < 2) {
      this.results.set([]);
      return;
    }
    this.searching.set(true);
    this.social.searchUsers(q).subscribe({
      next: (users) => {
        this.results.set(users);
        this.searching.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.searching.set(false);
        this.fail('[FriendsPage] Recherche impossible', e, 'Recherche impossible.');
      },
    });
  }

  invite(user: UserResult): void {
    this.act(user.id, this.social.invite(user.id), (r) =>
      r.status === 'accepted' ? `Toi et ${user.name} êtes maintenant amis.` : `Invitation envoyée à ${user.name}.`,
    );
  }

  accept(person: { requestId: string; id: string; name: string }): void {
    this.act(person.id, this.social.accept(person.requestId), () => `Toi et ${person.name} êtes maintenant amis.`);
  }

  /** Refuser, annuler ou retirer : même route côté API. */
  remove(person: { id: string; name: string }, kind: 'decline' | 'cancel' | 'unfriend'): void {
    if (kind === 'unfriend' && !confirm(`Retirer ${person.name} de tes amis ? Vos partages seront arrêtés.`)) return;
    const messages = {
      decline: `Demande de ${person.name} refusée.`,
      cancel: `Invitation à ${person.name} annulée.`,
      unfriend: `${person.name} n'est plus ton ami. Les partages sont arrêtés.`,
    };
    this.act(person.id, this.social.remove(person.id), () => messages[kind]);
  }

  initial(name: string): string {
    return (name || '?').charAt(0).toUpperCase();
  }

  private act<T>(id: string, request: import('rxjs').Observable<T>, message: (result: T) => string): void {
    if (this.busyId()) return;
    this.busyId.set(id);
    request.subscribe({
      next: (result) => {
        this.busyId.set(undefined);
        this.snackBar.open(message(result), 'OK', { duration: 4000 });
        this.refresh();
        this.find(this.search.value.trim());
      },
      error: (e: HttpErrorResponse) => {
        this.busyId.set(undefined);
        this.snackBar.open(e.error?.message ?? 'Action impossible, réessaie.', 'OK', { duration: 4000 });
        console.error('[FriendsPage] Action impossible', e);
        this.refresh();
      },
    });
  }

  private fail(log: string, error: HttpErrorResponse, message: string): void {
    console.error(log, error);
    this.error.set(error.error?.message ?? message);
  }

}
