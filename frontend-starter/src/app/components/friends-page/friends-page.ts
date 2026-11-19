import { Component, DestroyRef, inject, OnDestroy, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
import { FeedItem, FriendsList, UserResult } from '../../shared/models/social.model';
import { PublicTrack } from '../../shared/models/track.model';
import { SocialService } from '../../shared/services/social.service';
import { TrackService } from '../../shared/services/track.service';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { formatTime } from '../audio-player/format-time';
import { AudioPlayerComponent } from '../audio-player/audio-player';
import { CoverComponent } from '../cover/cover';
import { KhatamComponent } from '../khatam/khatam';
import { ShineDirective } from '../../shared/directives/shine.directive';

/** Ce que la page peut lire : une piste du fil, partagée ou publique. */
interface Playable {
  id: string;
  title: string;
}

/**
 * Mission 9 — page « Amis » :
 * rechercher et inviter des guitaristes, accepter / refuser les demandes,
 * voir l'activité des amis, écouter les pistes qu'ils partagent avec moi,
 * et retirer un ami (ce qui arrête les partages).
 */
@Component({
  imports: [ReactiveFormsModule, DatePipe, AudioPlayerComponent, CoverComponent, KhatamComponent, ShineDirective],
  templateUrl: './friends-page.html',
  styleUrl: './friends-page.css',
})
export class FriendsPageComponent implements OnDestroy {
  private readonly social = inject(SocialService);
  private readonly tracks = inject(TrackService);
  private readonly snackBar = inject(MatSnackBar);
  readonly engine = inject(AudioEngineService);

  readonly search = new FormControl('', { nonNullable: true });
  readonly results = signal<UserResult[]>([]);
  /** Texte réellement recherché : un signal, pour que la vue se mette à jour (application zoneless). */
  readonly query = signal('');
  readonly searching = signal(false);

  readonly lists = signal<FriendsList>({ friends: [], incoming: [], outgoing: [] });
  readonly feed = signal<FeedItem[]>([]);
  readonly shared = signal<PublicTrack[]>([]);
  readonly busyId = signal<string | undefined>(undefined);
  readonly error = signal('');

  readonly audioUrl = signal('');
  readonly currentTrack = signal<Playable | undefined>(undefined);
  readonly audioLoading = signal(false);
  readonly audioError = signal('');
  readonly formatTime = formatTime;

  constructor() {
    this.refresh();
    this.search.valueChanges
      .pipe(map((t) => t.trim()), debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((q) => this.find(q));
  }

  /** Recharge amis, demandes, activité et pistes partagées. */
  refresh(): void {
    this.error.set('');
    this.social.friends().subscribe({
      next: (lists) => this.lists.set(lists),
      error: (e: HttpErrorResponse) => this.fail('[FriendsPage] Amis indisponibles', e, 'Impossible de charger vos amis.'),
    });
    this.social.feed().subscribe({
      next: (feed) => this.feed.set(feed),
      error: (e: HttpErrorResponse) => this.fail('[FriendsPage] Activité indisponible', e, "Impossible de charger l'activité."),
    });
    this.social.sharedWithMe().subscribe({
      next: (page) => this.shared.set(page.items),
      error: (e: HttpErrorResponse) => this.fail('[FriendsPage] Partages indisponibles', e, 'Impossible de charger les pistes partagées.'),
    });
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

  /** Phrase du fil d'activité, sans le nom (affiché en gras à part). */
  describe(item: FeedItem): string {
    switch (item.type) {
      case 'take':
        return `a enregistré une prise : « ${item.track.title} »`;
      case 'share':
        return `a partagé « ${item.track.title} » avec toi`;
      case 'comment':
        return `a commenté « ${item.track.title} » à ${formatTime(item.comment?.time ?? 0)} :`;
      default:
        return `a publié « ${item.track.title} »`;
    }
  }

  play(track: Playable): void {
    if (this.currentTrack()?.id === track.id && this.audioUrl()) {
      this.engine.toggle();
      return;
    }
    this.currentTrack.set({ id: track.id, title: track.title });
    this.audioLoading.set(true);
    this.audioError.set('');
    this.tracks.audio(track.id).subscribe({
      next: (blob) => {
        this.revoke();
        this.audioUrl.set(URL.createObjectURL(blob));
        this.audioLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        console.error('[FriendsPage] Lecture impossible', error);
        this.revoke();
        this.audioError.set(error.status === 404 ? `« ${track.title} » n'est plus partagée avec toi.` : `Impossible de charger « ${track.title} ».`);
        this.audioLoading.set(false);
      },
    });
  }

  isPlaying(id: string): boolean {
    return this.currentTrack()?.id === id && this.engine.playing();
  }

  initial(name: string): string {
    return (name || '?').charAt(0).toUpperCase();
  }

  ngOnDestroy(): void {
    this.revoke();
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

  private revoke(): void {
    const url = this.audioUrl();
    if (url) URL.revokeObjectURL(url);
    this.audioUrl.set('');
  }
}
