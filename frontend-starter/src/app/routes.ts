import { Routes } from '@angular/router';
import { authGuard } from './shared/guards/auth.guard';
import { LEGACY_REDIRECTS } from './shared/navigation';
import { LoginPageComponent } from './components/login-page/login-page';
import { RegisterPageComponent } from './components/register-page/register-page';
import { SectionComponent } from './components/section/section';

/*
 * Architecture de l'information (A1 « Les pièces de la maison ») :
 * Accueil, Bibliothèque, Studio et Halqa, plus la Recherche et le Profil.
 * Les pages sont chargées à la demande (loadComponent) : la Table de DJ ou
 * l'accordeur ne sont téléchargés que si on y va.
 */

/** Anciens chemins (une page par exigence du TP) redirigés vers les nouveaux. */
const legacy: Routes = Object.entries(LEGACY_REDIRECTS).map(([path, target]) => ({ path, redirectTo: target }));

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'accueil' },
  { path: 'login', component: LoginPageComponent, title: 'Connexion · Dar Sout' },
  { path: 'register', component: RegisterPageComponent, title: 'Inscription · Dar Sout' },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      {
        path: 'accueil',
        title: 'Accueil · Dar Sout',
        loadComponent: () => import('./components/home-page/home-page').then((m) => m.HomePageComponent),
      },
      {
        path: 'recherche',
        title: 'Recherche · Dar Sout',
        loadComponent: () => import('./components/search-page/search-page').then((m) => m.SearchPageComponent),
      },
      {
        path: 'bibliotheque',
        component: SectionComponent,
        data: { room: 'bibliotheque' },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'pistes' },
          {
            path: 'pistes',
            title: 'Mes pistes · Dar Sout',
            loadComponent: () => import('./components/tracks-page/tracks-page').then((m) => m.TracksPageComponent),
          },
          {
            path: 'aimees',
            title: 'Aimées · Dar Sout',
            loadComponent: () => import('./components/liked-page/liked-page').then((m) => m.LikedPageComponent),
          },
          {
            path: 'partagees',
            title: 'Partagées avec moi · Dar Sout',
            loadComponent: () => import('./components/shared-page/shared-page').then((m) => m.SharedPageComponent),
          },
          {
            path: 'prises',
            title: 'Mes prises · Dar Sout',
            loadComponent: () => import('./components/takes-page/takes-page').then((m) => m.TakesPageComponent),
          },
        ],
      },
      {
        path: 'studio',
        component: SectionComponent,
        data: { room: 'studio' },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'record' },
          {
            path: 'record',
            title: 'Record · Dar Sout',
            loadComponent: () => import('./components/record-page/record-page').then((m) => m.RecordPageComponent),
          },
          {
            // Rendu : session studio sur une instru (voix, effets, mix).
            path: 'record/:id',
            title: 'Session studio · Dar Sout',
            loadComponent: () => import('./components/studio-session/studio-session').then((m) => m.StudioSessionComponent),
          },
          {
            path: 'outils',
            title: 'Outils · Dar Sout',
            loadComponent: () => import('./components/tools-page/tools-page').then((m) => m.ToolsPageComponent),
          },
          {
            path: 'table',
            title: 'Table · Dar Sout',
            loadComponent: () => import('./components/dj-page/dj-page').then((m) => m.DjPageComponent),
          },
        ],
      },
      {
        path: 'halqa',
        component: SectionComponent,
        data: { room: 'halqa' },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'gens' },
          {
            path: 'gens',
            title: 'Tes gens · Dar Sout',
            loadComponent: () => import('./components/friends-page/friends-page').then((m) => m.FriendsPageComponent),
          },
          {
            path: 'activite',
            title: 'Activité · Dar Sout',
            loadComponent: () => import('./components/activity-page/activity-page').then((m) => m.ActivityPageComponent),
          },
        ],
      },
      {
        path: 'profil',
        title: 'Profil · Dar Sout',
        loadComponent: () => import('./components/profile-page/profile-page').then((m) => m.ProfilePageComponent),
      },
      ...legacy,
    ],
  },
  { path: '**', redirectTo: 'accueil' },
];
