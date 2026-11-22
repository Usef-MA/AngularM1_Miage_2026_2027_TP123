import { LockupComponent } from '../lockup/lockup';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { KhatamComponent } from '../khatam/khatam';
import { AudioPlayerComponent } from '../audio-player/audio-player';
import { ThemeService } from '../../shared/services/theme.service';
import { PlaybackService } from '../../shared/services/playback.service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, KhatamComponent, AudioPlayerComponent, LockupComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class AppComponent {
  // inject() récupère un service déjà enregistré par Angular, sans passer
  // par un constructeur. AuthService expose le signal `token()` : le
  // template s'en sert pour savoir si un utilisateur est connecté.
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  /** Lecture partagée : le lecteur reste en place quand on change de page. */
  readonly playback = inject(PlaybackService);
  /** Instancié dès le démarrage pour appliquer l'apparence choisie (Auto / Clair / Sombre). */
  private readonly theme = inject(ThemeService);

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
