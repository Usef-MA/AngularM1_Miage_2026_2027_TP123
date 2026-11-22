import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { FeedItem } from '../../shared/models/social.model';
import { SocialService } from '../../shared/services/social.service';
import { groupByDay } from '../../shared/utils/feed';
import { FeedListComponent } from '../feed-list/feed-list';
import { LoaderComponent } from '../loader/loader';
import { KhatamComponent } from '../khatam/khatam';

/**
 * Halqa > Activité (exigence du TP « voir l'activité des amis ») : nouvelles
 * pistes, partages, prises et commentaires de ta halqa, groupés par jour.
 */
@Component({
  imports: [FeedListComponent, LoaderComponent, KhatamComponent, RouterLink],
  template: `
    <header class="head">
      <div>
        <h1>Activité</h1>
        <p class="muted">Ce qui se passe dans ta halqa : pistes, prises, partages et commentaires.</p>
      </div>
      <button type="button" class="plain" (click)="load()" [disabled]="loading()">Actualiser</button>
    </header>
    @if (loading() && !feed().length) {
      <app-loader label="Chargement de l’activité…" />
    } @else if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    } @else if (feed().length) {
      @for (group of groups(); track group.label) {
        <section class="day" [attr.aria-label]="group.label">
          <h2>{{ group.label }}</h2>
          <app-feed-list [items]="group.items" />
        </section>
      }
    } @else {
      <div class="empty">
        <span class="empty-arch" aria-hidden="true">
          <svg viewBox="0 0 70 84"><path d="M6 84V42C6 37 2 34 2 28A33 24 0 0 1 68 28C68 34 64 37 64 42V84" /></svg>
          <app-khatam />
        </span>
        <p class="muted">Ajoute des gens à ta halqa : leurs nouvelles pistes, prises et commentaires apparaîtront ici.</p>
        <a routerLink="/halqa/gens">Trouver des gens</a>
      </div>
    }
  `,
  styles: `
    :host { display: block; max-width: 720px; }
    .head { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1.2rem; }
    .head .muted { margin-top: 0.25rem; }
    .day { margin-top: 1.4rem; }
    .day h2 { margin: 0 0 0.4rem 0.6rem; font-size: 0.8rem; font-weight: 600; color: var(--muted); }
    .empty { padding: 2.5rem 0; text-align: center; }
    .empty a { display: inline-block; margin-top: 0.6rem; font-weight: 600; }
  `,
})
export class ActivityPageComponent {
  private readonly social = inject(SocialService);
  readonly feed = signal<FeedItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly groups = computed(() => groupByDay(this.feed()));

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.social.feed(50).subscribe({
      next: (feed) => {
        console.debug('[Activité]', feed.length, 'activité(s)');
        this.feed.set(feed);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        console.error('[Activité] Lecture impossible', error);
        this.error.set(error.error?.message ?? 'Impossible de charger l’activité.');
        this.loading.set(false);
      },
    });
  }
}
