import { FeedItem, Person } from '../models/social.model';
import { PublicTrack } from '../models/track.model';
import { dayLabel } from './feed';
import { fnv1a, GLAZES, mulberry32 } from './cover-tiles';

/**
 * Halqa : le cercle qu'on forme autour des musiciens et des conteurs sur la
 * place Jemaa el-Fna. Dans l'app, c'est ton cercle de musiciens : les gens avec
 * qui tu partages tes pistes privées. Fonctions pures de la page « Tes gens ».
 */

/** Place d'une personne autour du cercle, en % du carré (0 à 100), centre = (50, 50). */
export interface Seat {
  x: number;
  y: number;
}

/**
 * Répartit `count` places sur un cercle de rayon `radius` (en %), la première
 * en haut, puis dans le sens des aiguilles d'une montre.
 */
export function circleSeats(count: number, radius = 38): Seat[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
    return {
      x: Math.round((50 + radius * Math.cos(angle)) * 10) / 10,
      y: Math.round((50 + radius * Math.sin(angle)) * 10) / 10,
    };
  });
}

/** Couleur d'émail d'une personne, toujours la même pour un même nom. */
export function personColor(name: string): string {
  // Le bas du hachage FNV varie peu d'un prénom à l'autre : on le passe d'abord dans mulberry32.
  const r = mulberry32(fnv1a(name.trim().toLowerCase()))();
  return GLAZES[Math.floor(r * GLAZES.length)].hex;
}

/** Ce qu'on sait d'un ami : ce qu'il t'a partagé et quand il a bougé pour la dernière fois. */
export interface FriendStats {
  sharedWithMe: number;
  lastActivity: string | null;
}

/**
 * Compte, pour chaque ami, les pistes qu'il partage avec moi, et retient sa
 * dernière activité dans le fil (le fil est déjà trié du plus récent au plus ancien,
 * mais on compare quand même les dates pour ne pas en dépendre).
 */
export function friendStats(friends: Person[], shared: PublicTrack[], feed: FeedItem[]): Map<string, FriendStats> {
  const stats = new Map<string, FriendStats>(friends.map((f) => [f.id, { sharedWithMe: 0, lastActivity: null }]));
  for (const track of shared) {
    const s = stats.get(track.ownerId);
    if (s) s.sharedWithMe++;
  }
  for (const item of feed) {
    const s = stats.get(item.user.id);
    if (s && (!s.lastActivity || item.at > s.lastActivity)) s.lastActivity = item.at;
  }
  return stats;
}

/** « 2 pistes partagées avec toi · actif hier », ou une invitation à partager. */
export function statsLine(stats: FriendStats | undefined, now: Date = new Date()): string {
  const parts: string[] = [];
  const n = stats?.sharedWithMe ?? 0;
  parts.push(n === 0 ? 'Rien partagé avec toi pour l’instant' : `${n} piste${n > 1 ? 's' : ''} partagée${n > 1 ? 's' : ''} avec toi`);
  if (stats?.lastActivity) {
    const day = dayLabel(stats.lastActivity, now);
    parts.push(`actif ${day === 'Aujourd’hui' || day === 'Hier' ? day.toLowerCase() : 'le ' + day}`);
  }
  return parts.join(' · ');
}
