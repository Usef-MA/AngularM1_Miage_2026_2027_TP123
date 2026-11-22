/*
 * Fil d'activité de la halqa : phrases et regroupement par jour. Fonctions
 * pures, utilisées par Halqa > Activité et par l'aperçu de l'Accueil.
 */
import { FeedItem } from '../models/social.model';
import { formatTime } from '../../components/audio-player/format-time';

/** Phrase d'une activité, sans le nom (affiché en gras à part). */
export function describeFeed(item: FeedItem): string {
  switch (item.type) {
    case 'take':
      return `a enregistré une prise : « ${item.track.title} »`;
    case 'share':
      return `a partagé « ${item.track.title} » avec toi`;
    case 'comment':
      return `a commenté « ${item.track.title} » à ${formatTime(item.comment?.time ?? 0)} :`;
    default:
      return `a publié « ${item.track.title} »`;
  }
}

/** Libellé du jour : « Aujourd'hui », « Hier », puis la date (« 18 nov. »). */
export function dayLabel(at: string, now: Date = new Date()): string {
  const day = new Date(at);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((start(now) - start(day)) / 86_400_000);
  if (diff === 0) return 'Aujourd’hui';
  if (diff === 1) return 'Hier';
  return day.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

/** Regroupe le fil (déjà trié du plus récent au plus ancien) par jour, en gardant l'ordre. */
export function groupByDay(items: FeedItem[], now: Date = new Date()): { label: string; items: FeedItem[] }[] {
  const groups: { label: string; items: FeedItem[] }[] = [];
  for (const item of items) {
    const label = dayLabel(item.at, now);
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}
