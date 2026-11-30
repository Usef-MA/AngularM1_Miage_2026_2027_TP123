import { inject, provideAppInitializer } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideHttpClient, withInterceptors, withXhr } from "@angular/common/http";
import { provideRouter, withViewTransitions } from "@angular/router";
import { prefersReducedMotion } from './app/shared/utils/transition';
import { AppComponent } from './app/components/app/app';
import { routes } from './app/routes';
import { authInterceptor } from './app/shared/interceptors/auth.interceptor';
import { AuthService } from './app/shared/services/auth.service';

bootstrapApplication(AppComponent, {
  providers: [
    // Fondu entre les pages, et la pochette d'une instru qui « vole » jusqu'à la session studio.
    provideRouter(
      routes,
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition }) => prefersReducedMotion() && transition.skipTransition(),
      }),
    ),
    // withXhr : le backend fetch par défaut ne sait pas suivre la progression d'un upload (Mission 6).
    provideHttpClient(withXhr(), withInterceptors([authInterceptor])),
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
}).catch(console.error);
