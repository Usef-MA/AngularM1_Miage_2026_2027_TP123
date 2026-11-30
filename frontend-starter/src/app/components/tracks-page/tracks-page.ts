import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { finalize } from 'rxjs';
import { Track } from '../../shared/models/track.model';
import { TempoService } from '../../shared/services/tempo.service';
import { TrackService } from '../../shared/services/track.service';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { ArchSwitchComponent } from '../arch-switch/arch-switch';
import { CoverComponent } from '../cover/cover';
import { KhatamComponent } from '../khatam/khatam';
import { LoaderComponent } from '../loader/loader';
import { SocialService } from '../../shared/services/social.service';
import { Person } from '../../shared/models/social.model';

/** Mêmes règles que le backend (app.js : `allowed` et `MAX_FILE_SIZE`). */
const MAX_FILE_SIZE = 25 * 1024 * 1024;
/** Les 4 états d'un upload demandés par la Mission 6. */
type UploadState = 'idle' | 'uploading' | 'success' | 'error';

const FORMATS: Record<string, string> = {
  'audio/mpeg': 'MP3',
  'audio/wav': 'WAV',
  'audio/x-wav': 'WAV',
  'audio/ogg': 'OGG',
  'audio/mp4': 'M4A',
  'audio/x-m4a': 'M4A',
  // Mission 7 : prises enregistrées au micro dans Chrome.
  'audio/webm': 'WEBM',
};

@Component({
  imports: [ReactiveFormsModule, DatePipe, CoverComponent, KhatamComponent, LoaderComponent, ArchSwitchComponent],
  templateUrl: './tracks-page.html',
  styleUrl: './tracks-page.css',
})
export class TracksPageComponent {
  private readonly service = inject(TrackService);
  private readonly tempo = inject(TempoService);
  private readonly snackBar = inject(MatSnackBar);
  readonly engine = inject(AudioEngineService);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  // Bibliothèque paginée (Mission 2)
  readonly limit = 5;
  readonly tracks = signal<Track[]>([]);
  readonly page = signal(1);
  readonly pages = signal(1);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');

  // Upload (Mission 3)
  readonly title = new FormControl('', { nonNullable: true });
  readonly file = signal<File | undefined>(undefined);
  readonly uploadState = signal<UploadState>('idle');
  readonly progress = signal(0);
  readonly uploading = computed(() => this.uploadState() === 'uploading');
  readonly uploadError = signal('');
  readonly uploadSuccess = signal('');

  // Lecture : déléguée au service partagé (le lecteur est dans le cadre de l'application).
  readonly playback = inject(PlaybackService);
  readonly currentTrack = this.playback.current;
  readonly audioLoading = this.playback.loading;

  // Suppression (Mission 5) : id de la piste en cours de suppression.
  readonly deletingId = signal<string | undefined>(undefined);

  // Mission 9 : partage privé avec des amis.
  private readonly social = inject(SocialService);
  readonly shareFor = signal<Track | undefined>(undefined);
  readonly friends = signal<Person[]>([]);
  readonly shareSelection = signal<Set<string>>(new Set());
  readonly shareLoading = signal(false);
  readonly shareSaving = signal(false);

  // Mini-projet Mission 5 : id de la piste dont la visibilité est en cours de changement.
  readonly togglingId = signal<string | undefined>(undefined);

  constructor() {
    this.load();
    // Une prise envoyée depuis le lecteur : la liste se recharge (page 1).
    this.playback.trackAdded.pipe(takeUntilDestroyed()).subscribe(() => {
      this.page.set(1);
      this.load();
    });
  }

  choose(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.file.set(file);
    this.uploadState.set('idle');
    this.progress.set(0);
    this.uploadSuccess.set('');
    this.uploadError.set(file ? this.validate(file) : '');
    console.debug('[TracksPage] Fichier sélectionné', file?.name);
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.service.list(this.page(), this.limit).subscribe({
      next: (response) => {
        console.debug('[TracksPage] Pistes chargées', response.items.length);
        // Page vidée (dernière piste supprimée, ici ou dans un autre onglet) : on recule.
        if (response.items.length === 0 && response.page > response.pages) {
          this.page.set(response.pages);
          this.load();
          return;
        }
        this.tracks.set(response.items);
        // Le serveur fait foi : il peut corriger une page hors bornes.
        this.page.set(response.page);
        this.pages.set(response.pages);
        this.total.set(response.total);
        this.loading.set(false);
      },
      error: (error: { error?: { message?: string } }) => {
        console.error('[TracksPage] Chargement impossible', error);
        this.error.set(error.error?.message ?? 'Impossible de charger vos pistes.');
        this.loading.set(false);
      },
    });
  }

  go(page: number): void {
    if (page < 1 || page > this.pages() || this.loading()) return;
    this.page.set(page);
    this.load();
  }

  upload(): void {
    const file = this.file();
    // Empêche la double soumission pendant un envoi.
    if (this.uploading()) return;

    // Contrôle côté front : confort uniquement, le backend revérifie tout.
    const problem = file ? this.validate(file) : 'Choisissez un fichier audio.';
    if (problem || !file) {
      this.uploadError.set(problem);
      return;
    }

    const title = this.title.value.trim() || file.name;
    this.uploadState.set('uploading');
    this.progress.set(0);
    this.uploadError.set('');
    this.uploadSuccess.set('');
    // Contrôles désactivés pendant l'envoi (le champ fichier l'est via le template).
    this.title.disable();

    this.service
      .upload(file, title)
      .pipe(finalize(() => this.title.enable()))
      .subscribe({
        // Plusieurs événements arrivent pour UNE seule requête.
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress) {
            // total peut être inconnu : on ne calcule le pourcentage que s'il est fourni.
            if (event.total) this.progress.set(Math.round((100 * event.loaded) / event.total));
          } else if (event.type === HttpEventType.Response && event.body) {
            const track = event.body;
            console.debug('[TracksPage] Piste envoyée', track.id);
            // Tempo calculé depuis le fichier local, puis enregistré dans l'API.
            void this.tempo.ensure(track, file);
            this.progress.set(100);
            this.uploadState.set('success');
            this.uploadSuccess.set(`« ${track.title} » a bien été ajoutée.`);
            this.resetForm();
            this.page.set(1);
            this.load();
          }
        },
        error: (error: { error?: { message?: string } }) => {
          console.error('[TracksPage] Envoi impossible', error);
          this.uploadState.set('error');
          this.uploadError.set(error.error?.message ?? "L'envoi a échoué, réessayez.");
        },
      });
  }

  remove(track: Track): void {
    // Une seule suppression à la fois : empêche les doubles clics.
    if (this.deletingId()) return;
    if (!confirm(`Supprimer « ${track.title} » ? Cette action est définitive.`)) return;

    this.deletingId.set(track.id);
    this.service
      .remove(track.id)
      .pipe(finalize(() => this.deletingId.set(undefined)))
      .subscribe({
        next: () => {
          console.debug('[TracksPage] Piste supprimée', track.id);
          this.playback.stopIf(track.id);
          this.notify(`« ${track.title} » a été supprimée.`);
          this.load();
        },
        error: (error: HttpErrorResponse) => {
          if (error.status === 404) {
            // Déjà supprimée (autre onglet) ou pas à nous : cas prévu, la liste affichée est périmée.
            console.warn('[TracksPage] Piste déjà supprimée ou inaccessible', track.id);
            this.playback.stopIf(track.id);
            this.notify(`« ${track.title} » n'existe plus ou ne vous appartient pas.`);
            this.load();
            return;
          }
          console.error('[TracksPage] Suppression impossible', error);
          this.notify(error.error?.message ?? `Impossible de supprimer « ${track.title} ».`);
        },
      });
  }

  /**
   * Mini-projet Mission 5 : rend la piste publique (trouvable par tous dans la Recherche)
   * ou la repasse en privé. La ligne n'est modifiée qu'après la réponse du
   * serveur : l'icône affichée correspond toujours à l'état réel.
   */
  /** Renommer : la ligne passe en champ de saisie (Entrée = enregistrer, Échap = annuler). */
  readonly editingId = signal<string | undefined>(undefined);
  readonly draftTitle = signal('');
  readonly renaming = signal(false);

  startRename(track: Track): void {
    this.editingId.set(track.id);
    this.draftTitle.set(track.title);
    // Le champ apparaît au prochain rendu : on le sélectionne pour taper directement.
    setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('.rename-input');
      input?.focus();
      input?.select();
    });
  }

  cancelRename(): void {
    this.editingId.set(undefined);
  }

  saveTitle(track: Track): void {
    const title = this.draftTitle().trim();
    if (this.renaming() || !title) return;
    if (title === track.title) return this.cancelRename();
    this.renaming.set(true);
    this.service
      .rename(track.id, title)
      .pipe(finalize(() => this.renaming.set(false)))
      .subscribe({
        next: (updated) => {
          this.tracks.update((list) => list.map((item) => (item.id === track.id ? { ...item, title: updated.title } : item)));
          this.editingId.set(undefined);
          this.notify(`Piste renommée : « ${updated.title} ».`);
        },
        error: (error: HttpErrorResponse) => {
          console.error('[TracksPage] Renommage impossible', error);
          this.notify(error.error?.message ?? 'Le renommage a échoué, réessaie.');
        },
      });
  }

  toggleVisibility(track: Track): void {
    if (this.togglingId()) return;
    const isPublic = !track.isPublic;
    this.togglingId.set(track.id);
    this.service
      .setVisibility(track.id, isPublic)
      .pipe(finalize(() => this.togglingId.set(undefined)))
      .subscribe({
        next: (updated) => {
          console.debug('[TracksPage] Visibilité modifiée', track.id, updated.isPublic);
          this.tracks.update((list) =>
            list.map((item) => (item.id === track.id ? { ...item, isPublic: updated.isPublic } : item)),
          );
          this.notify(
            updated.isPublic
              ? `« ${track.title} » est publique : tout le monde peut la trouver dans la Recherche.`
              : `« ${track.title} » est de nouveau privée.`,
          );
        },
        error: (error: HttpErrorResponse) => {
          console.error('[TracksPage] Changement de visibilité impossible', error);
          if (error.status === 404) {
            this.notify(`« ${track.title} » n'existe plus.`);
            this.load();
            return;
          }
          this.notify(error.error?.message ?? `Impossible de modifier « ${track.title} ».`);
        },
      });
  }

  /** Ouvre la fenêtre de partage : mes amis, cochés s'ils ont déjà la piste. */
  openShare(track: Track): void {
    this.shareFor.set(track);
    this.shareSelection.set(new Set(track.sharedWith ?? []));
    this.shareLoading.set(true);
    this.social.friends().subscribe({
      next: (lists) => {
        this.friends.set(lists.friends);
        this.shareLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        console.error('[TracksPage] Amis indisponibles', error);
        this.shareLoading.set(false);
        this.notify('Impossible de charger tes amis.');
      },
    });
  }

  toggleShare(friendId: string): void {
    this.shareSelection.update((set) => {
      const next = new Set(set);
      if (next.has(friendId)) next.delete(friendId);
      else next.add(friendId);
      return next;
    });
  }

  /** Enregistre la liste : décocher un ami arrête le partage avec lui. */
  saveShare(): void {
    const track = this.shareFor();
    if (!track || this.shareSaving()) return;
    const userIds = [...this.shareSelection()];
    this.shareSaving.set(true);
    this.social
      .setShares(track.id, userIds)
      .pipe(finalize(() => this.shareSaving.set(false)))
      .subscribe({
        next: (updated) => {
          this.tracks.update((list) => list.map((t) => (t.id === track.id ? { ...t, sharedWith: updated.sharedWith ?? [] } : t)));
          this.shareFor.set(undefined);
          const n = userIds.length;
          this.notify(n ? `« ${track.title} » est partagée avec ${n} ${n > 1 ? 'amis' : 'ami'}.` : `Partage de « ${track.title} » arrêté.`);
        },
        error: (error: HttpErrorResponse) => {
          console.error('[TracksPage] Partage impossible', error);
          this.notify(error.error?.message ?? 'Partage impossible, réessaie.');
        },
      });
  }

  play(track: Track): void {
    this.playback.play(track);
  }

  /** Vrai si cette piste est celle du lecteur et qu'elle joue. */
  isPlaying(track: Track): boolean {
    return this.playback.isPlaying(track.id);
  }

  format(mimeType: string): string {
    return FORMATS[mimeType] ?? mimeType;
  }

  /** La taille renvoyée par l'API est en octets. */
  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  }

  private validate(file: File): string {
    if (!FORMATS[file.type]) return 'Format non accepté : choisissez un fichier MP3, WAV, OGG ou M4A.';
    if (file.size > MAX_FILE_SIZE) return `Fichier trop lourd (${this.formatSize(file.size)}) : 25 Mo maximum.`;
    return '';
  }

  private resetForm(): void {
    this.title.setValue('');
    this.file.set(undefined);
    // Un <input type="file"> ne se vide que via sa propriété value.
    const input = this.fileInput()?.nativeElement;
    if (input) input.value = '';
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'OK', { duration: 4000 });
  }

}
