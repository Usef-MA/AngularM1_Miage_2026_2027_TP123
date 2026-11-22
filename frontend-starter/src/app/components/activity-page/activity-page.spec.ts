import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { PlaybackService } from '../../shared/services/playback.service';
import { ActivityPageComponent } from './activity-page';

describe('ActivityPageComponent (Halqa > Activité)', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('charge 50 activités, les groupe par jour, et un clic sur la pochette lance la piste', () => {
    const play = vi.spyOn(TestBed.inject(PlaybackService), 'play').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(ActivityPageComponent);
    const now = new Date();
    const yesterday = new Date(now.getTime() - 86_400_000);
    http.expectOne('/api/feed?limit=50').flush([
      { type: 'share', at: now.toISOString(), user: { id: 'u1', name: 'Sanaa' }, track: { id: 't1', title: 'Nuit à Fès' } },
      { type: 'comment', at: yesterday.toISOString(), user: { id: 'u2', name: 'Amine' }, track: { id: 't2', title: 'Ma voix' }, comment: { id: 'c', time: 48, text: 'le break est lourd' } },
    ]);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect([...el.querySelectorAll('.day h2')].map((h) => h.textContent!.trim())).toEqual(['Aujourd’hui', 'Hier']);
    expect(el.textContent).toContain('Sanaa a partagé « Nuit à Fès » avec toi');
    expect(el.querySelector('.quote')!.textContent).toContain('le break est lourd');
    el.querySelector<HTMLButtonElement>('.mini-cover')!.click();
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ id: 't1', title: 'Nuit à Fès' }));
  });

  it('fil vide : invite à trouver des gens', () => {
    const fixture = TestBed.createComponent(ActivityPageComponent);
    http.expectOne('/api/feed?limit=50').flush([]);
    fixture.detectChanges();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.empty a');
    expect(link.getAttribute('href')).toBe('/halqa/gens');
  });

  it('erreur : message visible', () => {
    const fixture = TestBed.createComponent(ActivityPageComponent);
    http.expectOne('/api/feed?limit=50').flush({ message: 'Panne' }, { status: 500, statusText: 'Erreur' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Panne');
  });
});
