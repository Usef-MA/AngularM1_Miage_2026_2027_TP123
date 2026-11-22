/*
 * Bibliothèque (architecture A1) : fonctions pures pour les sous-pages
 * Aimées et Mes prises. Testées sans navigateur ni API.
 */
import { Track } from '../models/track.model';

/** Une prise et le titre de la piste sur laquelle elle a été posée (null si on ne la connaît pas). */
export interface TakeWithOrigin<T extends Track = Track> {
  track: T;
  origin: string | null;
}

/**
 * Garde les prises (pistes avec `basedOn`), les plus récentes d'abord, et
 * retrouve le titre de leur piste d'origine parmi les pistes connues.
 */
export function takesWithOrigin<T extends Track>(mine: T[], known: Track[] = []): TakeWithOrigin<T>[] {
  const titles = new Map<string, string>();
  for (const track of [...known, ...mine]) titles.set(track.id, track.title);
  return mine
    .filter((track) => !!track.basedOn)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((track) => ({ track, origin: titles.get(track.basedOn!) ?? null }));
}

/**
 * Pistes aimées à afficher : quand on retire un « J'aime » depuis la page,
 * la piste disparaît tout de suite. Tant que la liste des « J'aime » du
 * compte n'est pas relue, on montre tout ce que l'API a renvoyé.
 */
export function stillLiked<T extends { id: string }>(items: T[], liked: ReadonlySet<string>, loaded: boolean): T[] {
  return loaded ? items.filter((item) => liked.has(item.id)) : items;
}

/** Ajoute une page à une liste sans doublon (une piste peut glisser d'une page à l'autre). */
export function appendUnique<T extends { id: string }>(list: T[], page: T[]): T[] {
  const seen = new Set(list.map((item) => item.id));
  return [...list, ...page.filter((item) => !seen.has(item.id))];
}
