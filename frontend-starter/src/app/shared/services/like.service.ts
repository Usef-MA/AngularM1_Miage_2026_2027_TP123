import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Page } from '../models/page.model';
import { LikedTrack } from '../models/track.model';
import { AuthService } from './auth.service';

/** Ancienne clé : avant la route API, les « J'aime » restaient dans le navigateur. */
export const LIKES_STORAGE_KEY = 'darsout-likes';

/**
 * « J'aime » (Dar Sout), enregistrés dans le compte :
 * - à la connexion, on relit les pistes aimées (GET /api/likes/ids) ;
 * - au clic, l'étoile change tout de suite (mise à jour optimiste), puis
 *   PUT ou DELETE /api/tracks/:id/like ; si l'API refuse, on revient en arrière ;
 * - les « J'aime » de l'ancienne version (localStorage) sont envoyés une fois
 *   au compte, puis la clé est effacée.
 */
@Injectable({ providedIn: 'root' })
export class LikeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly liked = signal<ReadonlySet<string>>(new Set());
  /** Vrai quand la liste du compte a été relue. */
  readonly loaded = signal(false);

  constructor() {
    // Connexion : relire les « J'aime » du compte. Déconnexion : tout oublier.
    effect(() => {
      const token = this.auth.token();
      untracked(() => (token ? void this.load() : this.reset()));
    });
  }

  isLiked(id: string): boolean {
    return this.liked().has(id);
  }

  /** Aime ou n'aime plus ; renvoie le nouvel état (affiché tout de suite). */
  toggle(id: string): boolean {
    const liked = !this.liked().has(id);
    this.set(id, liked);
    const request = liked ? this.http.put(`/api/tracks/${id}/like`, {}) : this.http.delete(`/api/tracks/${id}/like`);
    request.subscribe({
      error: (error) => {
        console.error('[Likes] Enregistrement refusé, retour à l’état précédent', error);
        this.set(id, !liked);
      },
    });
    return liked;
  }

  /** Pistes aimées encore accessibles, les plus récemment aimées d'abord. */
  likedTracks(page = 1, limit = 20) {
    return this.http.get<Page<LikedTrack>>('/api/likes', { params: { page, limit } });
  }

  /** Relit les « J'aime » du compte, après avoir envoyé ceux de l'ancienne version. */
  async load(): Promise<void> {
    try {
      await this.migrateLegacy();
      const ids = await firstValueFrom(this.http.get<string[]>('/api/likes/ids'));
      this.liked.set(new Set(ids));
      this.loaded.set(true);
    } catch (error) {
      console.error('[Likes] Lecture des « J’aime » impossible', error);
    }
  }

  private reset(): void {
    this.liked.set(new Set());
    this.loaded.set(false);
  }

  private set(id: string, liked: boolean): void {
    const next = new Set(this.liked());
    if (liked) next.add(id);
    else next.delete(id);
    this.liked.set(next);
  }

  /** Envoie au compte les « J'aime » gardés dans ce navigateur, puis efface la clé. */
  private async migrateLegacy(): Promise<void> {
    const ids = readLegacyLikes();
    if (!ids.length) return;
    // Une piste supprimée depuis répond 404 : on l'ignore, sans bloquer les autres.
    await Promise.all(
      ids.map((id) =>
        firstValueFrom(this.http.put(`/api/tracks/${id}/like`, {})).catch((error) =>
          console.warn('[Likes] Ancien « J’aime » ignoré', id, error),
        ),
      ),
    );
    try {
      localStorage.removeItem(LIKES_STORAGE_KEY);
    } catch (error) {
      console.warn('[Likes] Ancienne clé non effacée', error);
    }
    console.log(`[Likes] ${ids.length} ancien(s) « J’aime » envoyé(s) au compte`);
  }
}

/** Lit les « J'aime » de l'ancienne version ; valeur absente ou abîmée = liste vide. */
export function readLegacyLikes(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
