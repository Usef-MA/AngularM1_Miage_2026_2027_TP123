import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { RecordPageComponent } from './record-page';

const t = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  id, title, createdAt: '2026-11-01', originalName: '', mimeType: '', size: 1, ...extra,
});
const page = (items: unknown[]) => ({ items, page: 1, limit: 20, total: items.length, pages: 1 });
const settle = () => new Promise((r) => setTimeout(r));

describe('RecordPageComponent (Studio > Record)', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).currentUser.set({ id: 'me', name: 'Youssef', email: '', createdAt: '' });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  async function load(mine: unknown[], pub: unknown[], shared: unknown[] | 'error' = []) {
    const fixture = TestBed.createComponent(RecordPageComponent);
    http.expectOne('/api/tracks?page=1&limit=20').flush(page(mine));
    http.expectOne('/api/tracks/public?page=1&limit=20').flush(page(pub));
    const sharedReq = http.expectOne('/api/tracks/shared?page=1&limit=20');
    if (shared === 'error') sharedReq.flush({}, { status: 500, statusText: 'Erreur' });
    else sharedReq.flush(page(shared));
    await settle();
    fixture.detectChanges();
    return fixture;
  }

  it('rassemble mes pistes, les publiques et les partagées, sans les prises, tempo connu d’abord', async () => {
    const fixture = await load(
      [t('a', 'Mon instru', { ownerId: 'me' }), t('p', 'Ma prise', { ownerId: 'me', basedOn: 'b' })],
      [t('b', 'Taliouine', { ownerId: 'o', ownerName: 'Sanaa', bpm: 82, createdAt: '2026-11-17' })],
      [t('c', 'Nuit à Fès', { ownerId: 'o', ownerName: 'Sanaa', bpm: 96, createdAt: '2026-11-22' })],
    );
    const titles = [...fixture.nativeElement.querySelectorAll('.instrus .title')].map((n: Element) => n.textContent!.trim());
    expect(titles).toEqual(['Nuit à Fès', 'Taliouine', 'Mon instru']);
    expect(fixture.nativeElement.querySelector('.instrus .muted').textContent).toContain('Sanaa · 96 BPM');
  });

  it('« Poser ma voix » lance l’instru et ouvre le panneau d’enregistrement', async () => {
    const record = vi.spyOn(TestBed.inject(PlaybackService), 'record').mockImplementation(() => undefined);
    const fixture = await load([], [t('b', 'Taliouine', { ownerId: 'o', ownerName: 'Sanaa', bpm: 82 })]);
    fixture.nativeElement.querySelector('.instrus button').click();
    expect(record).toHaveBeenCalledWith({ id: 'b', title: 'Taliouine', bpm: 82, ownerId: 'o' });
  });

  it('une source en panne n’empêche pas d’afficher les autres', async () => {
    const fixture = await load([t('a', 'Mon instru', { ownerId: 'me' })], [], 'error');
    expect(fixture.nativeElement.querySelectorAll('.instrus li').length).toBe(1);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });
});
