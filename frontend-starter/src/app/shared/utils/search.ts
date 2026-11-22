/*
 * Recherche unique (architecture A1, exigence « Search files ») : fonctions
 * pures pour chercher dans mes pistes côté navigateur. Les pistes publiques et
 * les gens sont cherchés par l'API (routes existantes, inchangées).
 */
import { UserResult } from '../models/social.model';
import { Track } from '../models/track.model';

/** Longueur minimale pour chercher des gens (même règle que GET /api/users/search). */
export const PEOPLE_MIN_LENGTH = 2;

/** Minuscules, sans accents ni espaces superflus : « Fès » et « fes » se valent. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr').replace(/\s+/g, ' ').trim();
}

/** Vrai si chaque mot de la recherche apparaît dans le texte (dans n'importe quel ordre). */
export function matchesQuery(text: string, query: string): boolean {
  const haystack = normalizeText(text);
  const words = normalizeText(query).split(' ').filter(Boolean);
  return words.length > 0 && words.every((word) => haystack.includes(word));
}

/** Mes pistes dont le titre ou le nom du fichier correspond, les plus récentes d'abord. */
export function searchMine<T extends Track>(tracks: T[], query: string, limit = 12): T[] {
  return tracks
    .filter((track) => matchesQuery(`${track.title} ${track.originalName}`, query))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/** État de la relation, en mots (résultats « Gens »). */
export function relationLabel(status: UserResult['status']): string {
  switch (status) {
    case 'friend':
      return 'Dans ta halqa';
    case 'outgoing':
      return 'Invitation envoyée';
    case 'incoming':
      return 'Veut rejoindre ta halqa';
    default:
      return '';
  }
}
