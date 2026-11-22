import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject } from 'rxjs';
import { Track } from '../models/track.model';
import { AudioEngineService } from './audio-engine.service';
import { TempoService } from './tempo.service';
import { TrackService } from './track.service';
import { AuthService } from './auth.service';
import { parseResume, RESUME_END_MARGIN_S, resumeKey, resumePosition, ResumeState, shouldSave } from '../utils/resume';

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
  private readonly auth = inject(AuthService);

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

  /** Accueil, carte « Reprendre » : dernière piste écoutée sur ce navigateur par ce compte. */
  readonly lastPlayed = signal<ResumeState | null>(null);
  /** Position à rejoindre dès que la piste reprise est chargée. */
  private pendingSeek: { id: string; position: number } | null = null;
  private lastSaved = { id: '', position: -Infinity };

  constructor() {
    // Changement de compte : on relit sa dernière piste.
    effect(() => {
      const userId = this.auth.currentUser()?.id;
      untracked(() => {
        this.lastPlayed.set(userId ? readResume(userId) : null);
        this.lastSaved = { id: '', position: -Infinity };
      });
    });
    // Pendant l'écoute : position enregistrée toutes les 5 s, à chaque pause et à chaque nouvelle piste.
    effect(() => {
      const track = this.current();
      const position = this.engine.currentTime();
      const playing = this.engine.playing();
      const duration = this.engine.duration();
      untracked(() => this.remember(track, position, playing, duration));
    });
    // Reprise : on rejoint la position dès que la durée est connue (piste chargée).
    effect(() => {
      const duration = this.engine.duration();
      const id = this.current()?.id;
      untracked(() => {
        if (!this.pendingSeek || duration <= 0 || this.pendingSeek.id !== id) return;
        // Position au-delà de la vraie fin (fichier remplacé, durée inconnue à l'enregistrement) : on repart du début.
        if (this.pendingSeek.position < duration - RESUME_END_MARGIN_S) this.engine.seek(this.pendingSeek.position);
        this.pendingSeek = null;
      });
    });
  }

  /** « Reprendre » : relance la dernière piste là où on s'était arrêté. */
  resume(state: ResumeState): void {
    if (this.isCurrent(state.id) && this.audioUrl()) {
      this.engine.toggle();
      return;
    }
    const position = resumePosition(state);
    this.pendingSeek = position > 0 ? { id: state.id, position } : null;
    console.log('[Playback] Reprendre', state.title, 'à', Math.round(position), 's');
    this.play({ id: state.id, title: state.title, bpm: state.bpm, ownerId: state.ownerId });
  }

  private remember(track: NowPlaying | undefined, position: number, playing: boolean, duration: number): void {
    const userId = this.auth.currentUser()?.id;
    // Pendant une reprise, la position repart de 0 le temps du chargement : on n'écrase rien.
    if (!track || !userId || this.pendingSeek?.id === track.id) return;
    const changed = track.id !== this.lastSaved.id;
    if (!changed && playing && !shouldSave(this.lastSaved.position, position)) return;
    if (!changed && !playing && Math.abs(position - this.lastSaved.position) < 0.5) return;
    const state: ResumeState = {
      id: track.id, title: track.title, bpm: this.bpm(), ownerId: track.ownerId, position, duration, at: new Date().toISOString(),
    };
    this.lastSaved = { id: track.id, position };
    this.lastPlayed.set(state);
    try {
      localStorage.setItem(resumeKey(userId), JSON.stringify(state));
    } catch (error) {
      console.warn('[Playback] Position non enregistrée', error);
    }
  }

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

/** Dernière piste enregistrée pour ce compte (localStorage protégé : stockage parfois bloqué). */
function readResume(userId: string): ResumeState | null {
  try {
    return parseResume(localStorage.getItem(resumeKey(userId)));
  } catch {
    return null;
  }
}
