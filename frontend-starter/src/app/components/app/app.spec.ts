import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { Component } from '@angular/core';
import { AuthService } from '../../shared/services/auth.service';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { AppComponent } from './app';

@Component({ template: '<p>Page A</p>' })
class PageA {}
@Component({ template: '<p>Page B</p>' })
class PageB {}

describe('AppComponent (lecteur unique)', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:piste');
    URL.revokeObjectURL = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'a', component: PageA },
          { path: 'b', component: PageB },
        ]),
      ],
    });
    TestBed.inject(AuthService).token.set('jwt');
    const engine = TestBed.inject(AudioEngineService);
    vi.spyOn(engine, 'load').mockImplementation(() => undefined);
    vi.spyOn(engine, 'stop').mockImplementation(() => undefined);
    vi.spyOn(engine, 'waveform').mockResolvedValue([]);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('le lecteur reste en place et la musique continue quand on change de page', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);
    const http = TestBed.inject(HttpTestingController);
    const engine = TestBed.inject(AudioEngineService);
    await router.navigateByUrl('/a');
    fixture.detectChanges();

    TestBed.inject(PlaybackService).play({ id: 't1', title: 'Gnaoua Groove' });
    http.expectOne('/api/tracks/t1/audio').flush(new Blob(['son']));
    fixture.detectChanges();
    const player = fixture.nativeElement.querySelector('app-audio-player');
    expect(player).not.toBeNull();
    expect(engine.load).toHaveBeenCalledWith('blob:piste');

    await router.navigateByUrl('/b');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Page B');
    // Même élément : le lecteur n'a pas été recréé, et la musique n'a pas été arrêtée.
    expect(fixture.nativeElement.querySelector('app-audio-player')).toBe(player);
    expect(engine.stop).not.toHaveBeenCalled();
    http.match((r) => r.url.endsWith('/comments')).forEach((r) => r.flush([]));
  });

  it('la déconnexion ferme le lecteur', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const playback = TestBed.inject(PlaybackService);
    playback.current.set({ id: 't1', title: 'Blues' });
    fixture.componentInstance.logout();
    expect(playback.current()).toBeUndefined();
  });

  it('la barre latérale montre les quatre pièces et les sous-pages de la Bibliothèque et du Studio', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const rooms = [...el.querySelectorAll('.rooms > a')].map((a) => a.textContent!.trim());
    expect(rooms).toEqual(['Accueil', 'Bibliothèque', 'Studio', 'Halqa']);
    const subs = [...el.querySelectorAll('.rooms .sub a')].map((a) => a.textContent!.trim());
    expect(subs).toEqual(['Mes pistes', 'Aimées', 'Partagées avec moi', 'Mes prises', 'Record', 'Outils', 'Table']);
    const tabs = [...el.querySelectorAll('.tabbar a')].map((a) => a.getAttribute('href'));
    expect(tabs).toEqual(['/accueil', '/bibliotheque', '/studio', '/halqa', '/recherche']);
    expect(el.querySelector('app-avatar-menu')).not.toBeNull();
  });

  it('la barre de recherche envoie vers /recherche?q=…', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#app-search');
    input.value = '  Fès ';
    fixture.nativeElement.querySelector('form[role="search"]').dispatchEvent(new Event('submit'));
    expect(navigate).toHaveBeenCalledWith(['/recherche'], { queryParams: { q: 'Fès' } });
  });

  it('⌘K va dans la barre de recherche ; si elle est cachée (téléphone), ouvre la page Recherche', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#app-search');

    // jsdom ne calcule pas la mise en page : offsetParent vaut null, comme un champ caché.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
    expect(navigate).toHaveBeenCalledWith('/recherche');

    Object.defineProperty(input, 'offsetParent', { configurable: true, get: () => document.body });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    expect(document.activeElement).toBe(input);
    expect(navigate).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }));
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
