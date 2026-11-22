import { Injectable, signal } from '@angular/core';

export const LIKES_STORAGE_KEY = 'darsout-likes';

/**
 * « J'aime » (Dar Sout) : les pistes aimées, gardées dans ce navigateur
 * (localStorage, lecture et écriture protégées : stockage parfois bloqué).
 */
@Injectable({ providedIn: 'root' })
export class LikeService {
  readonly liked = signal<ReadonlySet<string>>(this.read());

  isLiked(id: string): boolean {
    return this.liked().has(id);
  }

  /** Aime ou n'aime plus ; renvoie le nouvel état. */
  toggle(id: string): boolean {
    const next = new Set(this.liked());
    const liked = !next.delete(id);
    if (liked) next.add(id);
    this.liked.set(next);
    try {
      localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify([...next]));
    } catch (error) {
      console.warn('[Likes] Enregistrement impossible', error);
    }
    return liked;
  }

  private read(): ReadonlySet<string> {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY) ?? '[]');
      return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []);
    } catch {
      return new Set();
    }
  }
}
