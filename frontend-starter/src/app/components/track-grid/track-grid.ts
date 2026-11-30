import { Component, inject, input } from '@angular/core';
import { Track } from '../../shared/models/track.model';
import { PlaybackService } from '../../shared/services/playback.service';
import { ShineDirective } from '../../shared/directives/shine.directive';
import { CoverComponent } from '../cover/cover';
import { LikeButtonComponent } from '../like-button/like-button';

/** Une case de la grille : la piste et la ligne affichée sous son titre. */
export interface GridItem {
  track: Track;
  subtitle: string;
}

/**
 * Grille de pochettes de la Bibliothèque (Aimées, Partagées avec moi, Mes
 * prises) : clic sur la pochette = lecture ou pause dans le lecteur unique,
 * étoile = « J'aime » enregistré dans le compte.
 */
@Component({
  selector: 'app-track-grid',
  imports: [CoverComponent, LikeButtonComponent, ShineDirective],
  template: `
    <ul class="grid" [class.row]="layout() === 'row'" [attr.aria-label]="label()">
      @for (item of items(); track item.track.id) {
        <li class="tile" [class.playing]="playback.isCurrent(item.track.id)">
          <button
            type="button"
            class="cover"
            appShine
            (click)="play(item.track)"
            [attr.aria-label]="(playback.isPlaying(item.track.id) ? 'Mettre en pause ' : 'Lire ') + item.track.title"
          >
            <app-cover [seed]="item.track.title" [scrim]="false" [live]="playback.isCurrent(item.track.id)" />
          </button>
          <div class="info">
            <div class="text">
              <h3 class="tile-title">{{ item.track.title }}</h3>
              <p class="tile-meta muted">{{ item.subtitle }}</p>
            </div>
            <app-like-button [trackId]="item.track.id" [title]="item.track.title" />
          </div>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 1.4rem 1.1rem; margin: 0; padding: 0; list-style: none; }
    .tile { min-width: 0; }
    .cover { position: relative; display: block; width: 100%; aspect-ratio: 1; padding: 0; overflow: hidden; border-radius: var(--radius); box-shadow: var(--shadow); transition: transform 0.25s var(--ease); }
    .cover:hover:not(:disabled) { transform: perspective(700px) translateY(-3px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); }
    .cover:focus-visible { outline: 2px solid var(--acc); outline-offset: 3px; }
    .cover app-cover { position: absolute; inset: 0; }
    .info { display: flex; align-items: flex-start; gap: 0.2rem; margin-top: 0.5rem; }
    .text { flex: 1; min-width: 0; }
    .tile-title { overflow: hidden; font-size: 0.95rem; text-overflow: ellipsis; white-space: nowrap; }
    .tile.playing .tile-title { color: var(--accent); }
    .tile-meta { overflow: hidden; font-size: 0.8rem; text-overflow: ellipsis; white-space: nowrap; }
    /* Rangée (Accueil) : une seule ligne qui défile de côté, comme les rayons d'Apple Music. */
    /* Le titre n'est plus écrit sur la pochette (il est déjà dessous). Bord droit en fondu :
       on voit qu'il y a d'autres pochettes, et la dernière peut sortir du fondu en défilant. */
    .grid.row { grid-auto-flow: column; grid-template-columns: none; grid-auto-columns: minmax(150px, 1fr); overflow-x: auto; scrollbar-width: none; padding-bottom: 0.4rem; padding-inline-end: 3.5rem; -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 4.5rem), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 4.5rem), transparent); }
    .grid.row::-webkit-scrollbar { display: none; }
    @media (max-width: 820px) {
      .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.2rem 0.9rem; }
      .grid.row { grid-template-columns: none; grid-auto-columns: 42%; margin: 0 -1rem; padding: 0 3rem 0.4rem 1rem; scroll-padding-inline: 1rem; scroll-snap-type: x mandatory; }
      .grid.row .tile { scroll-snap-align: start; }
    }
    @media (prefers-reduced-motion: reduce) { .cover { transition: none; } }
  `,
})
export class TrackGridComponent {
  readonly playback = inject(PlaybackService);
  readonly items = input.required<GridItem[]>();
  readonly label = input('');
  /** « grid » (pages de la Bibliothèque) ou « row » (une rangée qui défile, Accueil). */
  readonly layout = input<'grid' | 'row'>('grid');

  play(track: Track): void {
    console.debug('[Bibliothèque] Lecture', track.title);
    this.playback.play({ id: track.id, title: track.title, bpm: track.bpm ?? null, ownerId: track.ownerId });
  }
}
