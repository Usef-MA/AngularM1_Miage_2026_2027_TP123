import { Component, computed, effect, inject, input, OnDestroy, signal } from '@angular/core';
import { AudioEngineService, Band, EQ_LIMIT, EqSettings } from '../../shared/services/audio-engine.service';

/** Affiche une durée en secondes sous la forme « 3:07 ». */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Préréglages de l'égaliseur pensés pour un guitariste. La guitare se
 * trouve surtout dans les médiums : les baisser laisse de la place pour
 * jouer sa propre partie par-dessus le backing track.
 */
export const PRESETS: { label: string; eq: EqSettings }[] = [
  { label: 'À plat', eq: { bass: 0, mid: 0, treble: 0 } },
  { label: 'Jouer par-dessus', eq: { bass: 2, mid: -8, treble: 0 } },
  { label: 'Guitare en avant', eq: { bass: -2, mid: 5, treble: 2 } },
  { label: 'Plus de basse', eq: { bass: 6, mid: 0, treble: -1 } },
];

/**
 * Lecteur studio (Mission 2) : barre de lecture fixée en bas de l'écran
 * et panneau « Studio » (égaliseur 3 bandes + balance).
 * Il ne fait qu'afficher l'état du moteur audio et lui transmettre les
 * actions de l'utilisateur : tout le traitement du son est dans
 * AudioEngineService. On peut donc le réutiliser sur d'autres pages.
 */
@Component({
  selector: 'app-audio-player',
  templateUrl: './audio-player.html',
  styleUrl: './audio-player.css',
})
export class AudioPlayerComponent implements OnDestroy {
  readonly engine = inject(AudioEngineService);

  /** URL du Blob à lire ; vide = rien à lire. */
  readonly src = input('');
  readonly title = input('');
  /** La page est en train de télécharger la piste. */
  readonly loading = input(false);
  /** Erreur de téléchargement à afficher (piste introuvable, réseau…). */
  readonly error = input('');

  readonly studioOpen = signal(false);
  readonly eqLimit = EQ_LIMIT;
  readonly bands: { id: Band; label: string; hint: string }[] = [
    { id: 'bass', label: 'Graves', hint: '200 Hz' },
    { id: 'mid', label: 'Médiums', hint: '1 kHz' },
    { id: 'treble', label: 'Aigus', hint: '4 kHz' },
  ];

  readonly presets = PRESETS;

  /** Préréglage qui correspond aux réglages actuels, s'il y en a un. */
  readonly activePreset = computed(() => {
    const eq = this.engine.eq();
    return PRESETS.find((p) => p.eq.bass === eq.bass && p.eq.mid === eq.mid && p.eq.treble === eq.treble)?.label;
  });

  /** Position de lecture en pourcentage, pour colorer la barre de progression. */
  readonly progress = computed(() => {
    const duration = this.engine.duration();
    return duration ? (100 * this.engine.currentTime()) / duration : 0;
  });

  readonly formatTime = formatTime;

  constructor() {
    // À chaque nouvelle URL, le moteur charge la piste ; URL vide = arrêt.
    effect(() => {
      const src = this.src();
      if (src) this.engine.load(src);
      else this.engine.stop();
    });
  }

  /** Valeur numérique d'un <input type="range"> au moment d'un événement. */
  value(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  applyPreset(eq: EqSettings): void {
    for (const band of this.bands) this.engine.setBand(band.id, eq[band.id]);
  }

  formatDb(value: number): string {
    return `${value > 0 ? '+' : ''}${value} dB`;
  }

  formatBalance(value: number): string {
    if (Math.abs(value) < 0.01) return 'Centre';
    return `${Math.round(Math.abs(value) * 100)} % ${value < 0 ? 'G' : 'D'}`;
  }

  ngOnDestroy(): void {
    // On quitte la page : la musique s'arrête avec le lecteur.
    this.engine.stop();
  }
}
