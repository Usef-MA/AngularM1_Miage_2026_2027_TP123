/*
 * Fonctions pures qui transforment les paramètres reçus du navigateur en
 * valeurs sûres pour Mongoose. Elles ne touchent pas à la base : on peut donc
 * les tester sans MongoDB.
 */

/** Longueur maximale acceptée pour un texte de recherche. */
export const MAX_SEARCH_LENGTH = 100;

/**
 * Valide `page` et `limit` : nombres entiers, page >= 1, 1 <= limit <= 20.
 * Une valeur absente ou invalide reprend sa valeur par défaut.
 */
export function parsePagination(query = {}) {
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const limit = Math.min(20, Math.max(1, Math.floor(Number(query.limit)) || 5));
  return { page, limit };
}

/**
 * Échappe les caractères spéciaux des expressions régulières. Sans cela, une
 * recherche « (solo » ferait planter la requête et « .* » renverrait tout.
 */
export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Nettoie le texte de recherche : chaîne uniquement, espaces retirés.
 * Retourne `null` si le texte est trop long (la route répond alors 400).
 */
export function normalizeSearch(raw) {
  if (typeof raw !== "string") return "";
  const text = raw.trim();
  return text.length > MAX_SEARCH_LENGTH ? null : text;
}

/**
 * Construit le filtre MongoDB des pistes publiques. Le texte, déjà nettoyé,
 * est recherché dans le titre sans tenir compte des majuscules.
 */
export function buildPublicFilter(search) {
  const filter = { isPublic: true };
  if (search) {
    filter.title = { $regex: escapeRegex(search), $options: "i" };
  }
  return filter;
}

/** Métadonnées de pagination communes à toutes les listes. */
export function pageResult(items, page, limit, total) {
  return {
    items,
    page,
    limit,
    total,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}
