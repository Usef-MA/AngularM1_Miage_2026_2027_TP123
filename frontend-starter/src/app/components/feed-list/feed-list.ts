import { Component, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FeedItem } from '../../shared/models/social.model';
import { PlaybackService } from '../../shared/services/playback.service';
import { describeFeed } from '../../shared/utils/feed';
import { personColor } from '../../shared/utils/halqa';
import { CoverComponent } from '../cover/cover';

/**
 * Une liste d'activités de la halqa (qui, quoi, quand), avec la pochette de
 * la piste : clic = écouter. Utilisée par Halqa > Activité et par l'Accueil.
 */
@Component({
  selector: 'app-feed-list',
  imports: [DatePipe, CoverComponent],
  template: `
    <ul class="feed">
      @for (item of items(); track item.type + item.at + item.track.id) {
        <li class="event" [class.playing]="playback.isCurrent(item.track.id)">
          <span class="who" aria-hidden="true" [style.background]="color(item.user.name)">{{ item.user.name.charAt(0).toUpperCase() }}</span>
          <div class="what">
            <p><strong>{{ item.user.name }}</strong> {{ describe(item) }}</p>
            @if (item.comment) {
              <p class="quote">« {{ item.comment.text }} »</p>
            }
            <time class="muted" [attr.datetime]="item.at">{{ item.at | date: (compact() ? 'd MMM' : 'HH:mm') }}</time>
          </div>
          <button
            type="button"
            class="mini-cover"
            (click)="play(item)"
            [attr.aria-label]="(playback.isPlaying(item.track.id) ? 'Mettre en pause ' : 'Écouter ') + item.track.title"
          >
            <app-cover [seed]="item.track.title" [scrim]="false" [live]="playback.isCurrent(item.track.id)" />
          </button>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    .feed { display: grid; gap: 0.2rem; margin: 0; padding: 0; list-style: none; }
    .event { display: flex; align-items: center; gap: 0.8rem; padding: 0.55rem 0.6rem; border-radius: var(--radius-sm); transition: background-color 0.25s var(--ease); }
    .event:hover { background: var(--hover); }
    /* Initiale dans une petite arche, comme l'avatar. */
    .who {
      display: grid; place-items: center; flex: none; width: 30px; height: 34px; padding-top: 4px;
      font-size: 0.85rem; font-weight: 700; color: #ffffff; background: var(--acc); text-shadow: 0 1px 2px #00000059; border-radius: 999px 999px 5px 5px;
    }
    .what { display: grid; flex: 1; gap: 0.1rem; min-width: 0; font-size: 0.9rem; }
    .what time { font-size: 0.75rem; }
    .event.playing strong { color: var(--accent); }
    .quote { font-style: italic; color: var(--text); }
    .mini-cover { position: relative; flex: none; width: 46px; height: 46px; padding: 0; overflow: hidden; border-radius: 8px; box-shadow: var(--shadow); }
    .mini-cover:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
    .mini-cover app-cover { position: absolute; inset: 0; }
    @media (prefers-reduced-motion: reduce) { .event { transition: none; } }
  `,
})
export class FeedListComponent {
  readonly playback = inject(PlaybackService);
  readonly items = input.required<FeedItem[]>();
  /** Aperçu (Accueil) : la date ; fil groupé par jour (Activité) : l'heure. */
  readonly compact = input(false);
  readonly describe = describeFeed;
  /** Même couleur d'émail par personne que dans le cercle de la Halqa. */
  readonly color = personColor;

  play(item: FeedItem): void {
    this.playback.play({ id: item.track.id, title: item.track.title, bpm: item.track.bpm ?? null, ownerId: item.track.ownerId });
  }
}
