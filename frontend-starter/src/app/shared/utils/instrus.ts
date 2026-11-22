/*
 * « Instrus pour poser ta voix » (Studio > Record et Accueil) : parmi les
 * pistes que je peux écouter, celles sur lesquelles on peut enregistrer.
 * Fonction pure, testée sans API.
 */
import { Track } from '../models/track.model';

export interface Instru {
  track: Track;
  /** « Toi » pour mes pistes, sinon le nom du propriétaire. */
  owner: string;
}

/**
 * Garde les pistes d'origine (pas les prises), sans doublon, celles dont le
 * tempo est connu d'abord (le métronome et le fond s'y calent), puis les plus
 * récentes. `meId` sert à afficher « Toi ».
 */
export function pickInstrus(tracks: (Track & { ownerName?: string })[], meId: string | undefined, limit = 12): Instru[] {
  const seen = new Set<string>();
  return tracks
    .filter((track) => !track.basedOn && !seen.has(track.id) && seen.add(track.id))
    .sort((a, b) => Number(!!b.bpm) - Number(!!a.bpm) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
    .map((track) => ({ track, owner: track.ownerId && track.ownerId === meId ? 'Toi' : (track.ownerName ?? 'Toi') }));
}

/** Ligne sous le titre : propriétaire et tempo (« Sanaa · 82 BPM »). */
export function instruLine(instru: Instru): string {
  return [instru.owner, instru.track.bpm ? `${instru.track.bpm} BPM` : 'tempo inconnu'].join(' · ');
}
