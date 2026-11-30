import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { KhatamComponent } from '../khatam/khatam';
import { MedinaSkyComponent } from '../medina-sky/medina-sky';
import { skyFor, skyHour } from '../../shared/utils/sky';
import { AudioPlayerComponent } from '../audio-player/audio-player';
import { LockupComponent } from '../lockup/lockup';
import { RoomIconComponent } from '../room-icon/room-icon';
import { AvatarMenuComponent } from '../avatar-menu/avatar-menu';
import { ThemeService } from '../../shared/services/theme.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { isSearchShortcut, MOBILE_TABS, ROOMS, shortcutLabel } from '../../shared/navigation';

@Component({
  selector: 'app-root',
  imports: [
    MedinaSkyComponent,
    RouterLink, RouterLinkActive, RouterOutlet, KhatamComponent, AudioPlayerComponent, LockupComponent,
    RoomIconComponent, AvatarMenuComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class AppComponent {
  /** Heure du ciel de la page de connexion (?heure=6 pour la démo). */
  readonly hour = skyHour(location.search, new Date());
  /** Ses couleurs, transmises à la carte de connexion pour qu'elle prenne la teinte du ciel. */
  readonly sky = skyFor(this.hour);
  // inject() récupère un service déjà enregistré par Angular, sans passer
  // par un constructeur. AuthService expose le signal `token()` : le
  // template s'en sert pour savoir si un utilisateur est connecté.
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  /** Lecture partagée : le lecteur reste en place quand on change de page. */
  readonly playback = inject(PlaybackService);
  /** Instancié dès le démarrage pour appliquer l'apparence choisie (Auto / Clair / Sombre). */
  private readonly theme = inject(ThemeService);

  /** Les quatre pièces de la maison (A1) et la barre d'onglets du téléphone. */
  readonly rooms = ROOMS;
  readonly mobileTabs = MOBILE_TABS;
  readonly shortcut = shortcutLabel(globalThis.navigator?.platform ?? '');

  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('searchBox');

  /** Envoie le texte tapé dans la barre du haut vers la page Recherche. */
  search(event: Event): void {
    event.preventDefault();
    const input = this.searchBox()?.nativeElement;
    const q = input?.value.trim() ?? '';
    console.debug('[Recherche] Depuis la barre du haut :', q);
    void this.router.navigate(['/recherche'], { queryParams: q ? { q } : {} });
    // La page Recherche affiche le texte dans son propre champ : celui du haut se vide.
    if (input) {
      input.value = '';
      input.blur();
    }
  }

  /** ⌘K / Ctrl+K : va dans la barre de recherche (ou sur la page Recherche si elle est cachée, sur téléphone). */
  onKeydown(event: KeyboardEvent): void {
    if (!this.auth.token() || !isSearchShortcut(event)) return;
    event.preventDefault();
    const input = this.searchBox()?.nativeElement;
    if (input && input.offsetParent !== null) {
      input.focus();
      input.select();
    } else {
      void this.router.navigateByUrl('/recherche');
    }
  }

  /**
   * Déconnecte l'utilisateur.
   * AuthService.logout() vide le token et le profil (localStorage +
   * signals) ; on renvoie ensuite l'utilisateur vers la page de connexion.
   */
  logout(): void {
    this.playback.stop();
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
