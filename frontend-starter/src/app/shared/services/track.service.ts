import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Page } from '../models/page.model';
import { PublicTrack, Track } from '../models/track.model';

/** Encapsulates all HTTP operations for backing tracks. */
@Injectable({ providedIn: 'root' })
export class TrackService {
  private readonly http = inject(HttpClient);

  list(page = 1, limit = 5) {
    return this.http.get<Page<Track>>('/api/tracks', {
      params: { page, limit },
    });
  }

  /**
   * Mini-projet : pistes publiques de tous les utilisateurs, les plus récentes
   * d'abord. `q` (facultatif) filtre sur le titre ; il n'est envoyé que s'il est rempli.
   */
  discover(q = '', page = 1, limit = 12) {
    const params: Record<string, string | number> = { page, limit };
    if (q.trim()) params['q'] = q.trim();
    return this.http.get<Page<PublicTrack>>('/api/tracks/public', { params });
  }

  /** Mini-projet : rend une de mes pistes publique ou privée. */
  setVisibility(id: string, isPublic: boolean) {
    return this.http.patch<Track>(`/api/tracks/${id}/visibility`, { isPublic });
  }

  /** `basedOn` (Mission 7) : piste par-dessus laquelle une prise a été enregistrée. */
  /** Dar Sout : enregistre le tempo détecté par le navigateur (propriétaire seulement). */
  /** Renomme une de mes pistes. */
  rename(id: string, title: string) {
    return this.http.patch<Track>(`/api/tracks/${id}/title`, { title });
  }

  setBpm(id: string, bpm: number) {
    return this.http.patch<Track>(`/api/tracks/${id}/bpm`, { bpm });
  }

  upload(file: File, title: string, basedOn?: string) {
    const body = new FormData();
    body.append('audio', file);
    body.append('title', title);
    if (basedOn) body.append('basedOn', basedOn);
    // observe: 'events' : on reçoit chaque étape (progression, réponse) et pas seulement la piste finale.
    return this.http.post<Track>('/api/tracks', body, {
      reportProgress: true,
      observe: 'events',
    });
  }

  audio(id: string) {
    return this.http.get(`/api/tracks/${id}/audio`, {
      responseType: 'blob',
    });
  }

  /** Le backend répond 204 (aucun corps) ou 404 si la piste n'existe plus ou n'est pas à nous. */
  remove(id: string) {
    return this.http.delete<void>(`/api/tracks/${id}`);
  }
}
