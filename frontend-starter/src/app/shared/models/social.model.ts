import { PublicTrack } from './track.model';

/** Mission 9 : un utilisateur trouvé par la recherche, avec l'état de notre relation. */
export interface UserResult {
  id: string;
  name: string;
  status: 'none' | 'friend' | 'outgoing' | 'incoming';
  requestId: string | null;
}

export interface Person {
  id: string;
  name: string;
  requestId: string;
  since?: string;
}

export interface FriendsList {
  friends: Person[];
  incoming: Person[];
  outgoing: Person[];
}

/** Commentaire placé à un moment de la piste (en secondes). */
export interface TrackComment {
  id: string;
  trackId: string;
  time: number;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}

/** Une ligne du fil d'activité des amis. */
export interface FeedItem {
  type: 'track' | 'share' | 'take' | 'comment';
  at: string;
  user: { id: string; name: string };
  track: Partial<PublicTrack> & { id: string; title: string };
  comment?: { id: string; time: number; text: string };
}
