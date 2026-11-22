import { inject, Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { detectBpm, mixToMono, TEMPO_SECONDS, validBpm } from '../utils/tempo';
import { AuthService } from './auth.service';
import { TrackService } from './track.service';

/** Ce qu'il faut savoir d'une piste pour connaître son tempo. */
export interface TempoTrack {
  id: string;
  bpm?: number | null;
  ownerId?: string;
}

/**
 * Tempo des pistes (Dar Sout) : il règle la vitesse du fond « En lecture ».
 *
 * Calculé dans le navigateur (décodage + detectBpm) après un upload, ou à la
 * première lecture d'une piste qui n'en a pas encore. Si la piste est à moi,
 * le résultat est enregistré dans l'API (PATCH /api/tracks/:id/bpm) ; sinon il
 * reste en mémoire pour la session.
 */
@Injectable({ providedIn: 'root' })
export class TempoService {
  private readonly tracks = inject(TrackService);
  private readonly auth = inject(AuthService);
  private readonly pending = new Set<string>();

  /** Tempos connus, par identifiant de piste. */
  readonly known = signal<Record<string, number>>({});

  bpmOf(id: string | undefined): number | null {
    return id ? (this.known()[id] ?? null) : null;
  }

  /** Assure que le tempo de la piste est connu ; `audio` = le fichier ou le Blob déjà téléchargé. */
  async ensure(track: TempoTrack, audio: Blob): Promise<number | null> {
    if (track.bpm) {
      this.store(track.id, track.bpm);
      return track.bpm;
    }
    const cached = this.bpmOf(track.id);
    if (cached || this.pending.has(track.id)) return cached;
    this.pending.add(track.id);
    try {
      const bpm = await this.analyze(audio);
      if (bpm === null) return null;
      this.store(track.id, bpm);
      if (track.ownerId && track.ownerId === this.auth.currentUser()?.id) this.save(track.id, bpm);
      return bpm;
    } catch (error) {
      console.warn('[Tempo] Analyse impossible', error);
      return null;
    } finally {
      this.pending.delete(track.id);
    }
  }

  /** Décode l'audio, garde 60 s en mono et calcule le tempo. */
  async analyze(audio: Blob): Promise<number | null> {
    const Offline = globalThis.OfflineAudioContext;
    if (!Offline) return null;
    const context = new Offline(1, 1, 44100);
    const buffer = await context.decodeAudioData(await audio.arrayBuffer());
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    const bpm = validBpm(detectBpm(mixToMono(channels, buffer.sampleRate, TEMPO_SECONDS), buffer.sampleRate));
    console.debug('[Tempo] Tempo détecté', bpm);
    return bpm;
  }

  private store(id: string, bpm: number): void {
    this.known.update((known) => (known[id] === bpm ? known : { ...known, [id]: bpm }));
  }

  private save(id: string, bpm: number): void {
    this.tracks.setBpm(id, bpm).subscribe({
      next: () => console.debug('[Tempo] Tempo enregistré', id, bpm),
      error: (error: HttpErrorResponse) => console.warn('[Tempo] Enregistrement impossible', error.status),
    });
  }
}
