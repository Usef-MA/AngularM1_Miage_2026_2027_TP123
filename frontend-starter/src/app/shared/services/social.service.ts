import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FeedItem, FriendsList, TrackComment, UserResult } from '../models/social.model';
import { Page } from '../models/page.model';
import { PublicTrack, Track } from '../models/track.model';

/** Mission 9 : toutes les requêtes « sociales » (amis, partage, commentaires, activité). */
@Injectable({ providedIn: 'root' })
export class SocialService {
  private readonly http = inject(HttpClient);

  searchUsers(q: string) {
    return this.http.get<UserResult[]>('/api/users/search', { params: { q: q.trim() } });
  }

  friends() {
    return this.http.get<FriendsList>('/api/friends');
  }

  invite(userId: string) {
    return this.http.post<{ id: string; status: 'pending' | 'accepted' }>('/api/friends/requests', { userId });
  }

  accept(requestId: string) {
    return this.http.post<{ id: string; status: 'accepted' }>(`/api/friends/requests/${requestId}/accept`, {});
  }

  /** Retirer un ami, refuser ou annuler une demande. */
  remove(userId: string) {
    return this.http.delete<void>(`/api/friends/${userId}`);
  }

  sharedWithMe(page = 1, limit = 12) {
    return this.http.get<Page<PublicTrack>>('/api/tracks/shared', { params: { page, limit } });
  }

  /** La liste remplace l'ancienne : un ami retiré ne voit plus la piste. */
  setShares(trackId: string, userIds: string[]) {
    return this.http.put<Track>(`/api/tracks/${trackId}/shares`, { userIds });
  }

  comments(trackId: string) {
    return this.http.get<TrackComment[]>(`/api/tracks/${trackId}/comments`);
  }

  addComment(trackId: string, time: number, text: string) {
    return this.http.post<TrackComment>(`/api/tracks/${trackId}/comments`, { time, text });
  }

  deleteComment(id: string) {
    return this.http.delete<void>(`/api/comments/${id}`);
  }

  feed(limit = 20) {
    return this.http.get<FeedItem[]>('/api/feed', { params: { limit } });
  }
}
