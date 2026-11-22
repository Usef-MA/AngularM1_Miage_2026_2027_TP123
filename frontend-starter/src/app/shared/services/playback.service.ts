import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject } from 'rxjs';
import { Track } from '../models/track.model';
import { AudioEngineService } from './audio-engine.service';
import { TempoService } from './tempo.service';
import { TrackService } from './track.service';

/** Ce que le lecteur a besoin de connaître d'une piste. */
export interface NowPlaying {
  id: string;
  title: string;
  /** Dar Sout : tempo déjà connu et propriétaire (pour enregistrer le tempo détecté). */
  bpm?: number | null;
  ownerId?: string;
}

/**
 * Lecture partagée par toute l'application.
 *
 * Avant, chaque page (Mes pistes, Découvrir, Amis) avait son propre lecteur :
 * changer de page détruisait le lecteur et coupait la musique. Maintenant les
 * pages demandent seulement « joue cette piste » à ce service, et UN seul
 * lecteur, placé dans le cadre de l'application (app.html), affiche son état.
 * La musique continue quand on change de page, comme dans Apple Music.
 */
@Injectable({ providedIn: 'root' })
export class PlaybackService {
  private readonly tracks = inject(TrackService);
  private readonly engine = inject(AudioEngineService);
  private readonly tempo = inject(TempoService);

  readonly current = signal<NowPlaying | undefined>(undefined);
  /** URL locale (Blob) de la piste téléchargée avec le JWT. */
  readonly audioUrl = signal('');
  /** Tempo de la piste en cours (null tant qu'il n'est pas connu). */
  readonly bpm = computed(() => this.tempo.bpmOf(this.current()?.id) ?? this.current()?.bpm ?? null);
  readonly loading = signal(false);
  readonly error = signal('');
  /** Une prise vient d'être envoyée depuis le lecteur (Mes pistes recharge sa liste). */
  readonly trackAdded = new Subject<Track>();
  /**
   * Studio > Record : le lecteur doit ouvrir son panneau « Enregistrer ».
   * Le lecteur remet ce signal à false dès qu'il l'a pris en compte.
   */
  readonly recordPending = signal(false);

  /** « Poser ma voix » : lance l'instru (si ce n'est pas déjà elle) et ouvre le panneau d'enregistrement. */
  record(track: NowPlaying): void {
    if (!this.isCurrent(track.id)) this.play(track);
    this.recordPending.set(true);
  }

  /** Lance une piste ; la même piste une seconde fois = pause / reprise, sans la retélécharger. */
  play(track: NowPlaying): void {
    if (this.current()?.id === track.id && this.audioUrl()) {
      this.engine.toggle();
      return;
    }
    this.current.set({ id: track.id, title: track.title, bpm: track.bpm ?? null, ownerId: track.ownerId });
    this.loading.set(true);
    this.error.set('');
    this.tracks.audio(track.id).subscribe({
      next: (blob) => {
        // Une autre piste a pu être demandée pendant le téléchargement : on ignore celle-ci.
        if (this.current()?.id !== track.id) return;
        this.revoke();
        this.audioUrl.set(URL.createObjectURL(blob));
        this.loading.set(false);
        // Tempo : déjà connu, sinon calculé depuis le fichier téléchargé (fond « En lecture »).
        void this.tempo.ensure(track, blob);
      },
      error: (error: HttpErrorResponse) => {
        console.error('[Playback] Lecture impossible', error);
        if (this.current()?.id !== track.id) return;
        this.revoke();
        // 404 : supprimée, repassée en privé ou plus partagée avec moi.
        this.error.set(error.status === 404 ? `« ${track.title} » n'est plus disponible.` : `Impossible de charger « ${track.title} ».`);
        this.loading.set(false);
      },
    });
  }

  isCurrent(id: string): boolean {
    return this.current()?.id === id;
  }

  /** Vrai si cette piste est celle du lecteur et qu'elle joue. */
  isPlaying(id: string): boolean {
    return this.isCurrent(id) && this.engine.playing();
  }

  /** Ferme le lecteur si c'est cette piste qui joue (piste supprimée). */
  stopIf(id: string): void {
    if (this.isCurrent(id)) this.stop();
  }

  /** Ferme le lecteur (déconnexion, piste supprimée). */
  stop(): void {
    this.revoke();
    this.current.set(undefined);
    this.loading.set(false);
    this.error.set('');
  }

  private revoke(): void {
    const url = this.audioUrl();
    if (url) URL.revokeObjectURL(url);
    this.audioUrl.set('');
  }
}
