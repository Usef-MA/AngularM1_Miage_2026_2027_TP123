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
});
