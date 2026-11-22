/** Audio track metadata returned by the API. */
export interface Track {
  id: string;
  title: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  /** Mini-projet : propriétaire de la piste. */
  ownerId?: string;
  /** Mini-projet : une piste est privée (false) par défaut. */
  isPublic?: boolean;
  /** Mission 7 : piste d'origine d'une prise enregistrée par-dessus (null sinon). */
  basedOn?: string | null;
  /** Mission 9 : amis avec qui la piste est partagée (visible par le propriétaire seulement). */
  sharedWith?: string[];
  /** Dar Sout : tempo détecté (null si inconnu). */
  bpm?: number | null;
}

/** Piste publique renvoyée par GET /api/tracks/public : avec le nom du propriétaire. */
export interface PublicTrack extends Track {
  ownerId: string;
  ownerName: string;
  isPublic: true;
}

/** Piste aimée renvoyée par GET /api/likes (Dar Sout) : avec la date du « J'aime ». */
export interface LikedTrack extends Track {
  ownerId: string;
  ownerName: string;
  likedAt: string;
}
