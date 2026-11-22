import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TakesPageComponent } from './takes-page';

const track = (id: string, title: string, createdAt: string, basedOn: string | null = null) => ({
  id, title, createdAt, basedOn, originalName: '', mimeType: '', size: 1,
});
const page = (items: unknown[], p = 1, pages = 1) => ({ items, page: p, limit: 20, total: items.length, pages });
const flushMicrotasks = () => new Promise((r) => setTimeout(r));

describe('TakesPageComponent (Bibliothèque > Mes prises)', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('relit toutes mes pages, garde les prises et retrouve le titre de l’origine', async () => {
    const fixture = TestBed.createComponent(TakesPageComponent);
    http.expectOne('/api/tracks?page=1&limit=20').flush(page([track('a', 'Mon instru', '2026-11-01'), track('p1', 'Prise sur mon instru', '2026-11-02', 'a')], 1, 2));
    await flushMicrotasks();
    http.expectOne('/api/tracks?page=2&limit=20').flush(page([track('p2', 'Ma voix sur Taliouine', '2026-11-03', 'x')], 2, 2));
    await flushMicrotasks();
    http.expectOne('/api/tracks/shared?page=1&limit=20').flush(page([]));
    http.expectOne('/api/likes?page=1&limit=20').flush(page([track('x', 'Taliouine', '2026-10-01')]));
    await flushMicrotasks();
    fixture.detectChanges();
    const titles = [...fixture.nativeElement.querySelectorAll('.tile-title')].map((n: Element) => n.textContent!.trim());
    const subs = [...fixture.nativeElement.querySelectorAll('.tile-meta')].map((n: Element) => n.textContent!.trim());
    expect(titles).toEqual(['Ma voix sur Taliouine', 'Prise sur mon instru']);
    expect(subs).toEqual(['Sur « Taliouine »', 'Sur « Mon instru »']);
  });

  it('sans prise : message d’aide', async () => {
    const fixture = TestBed.createComponent(TakesPageComponent);
    http.expectOne('/api/tracks?page=1&limit=20').flush(page([track('a', 'Mon instru', '2026-11-01')]));
    await flushMicrotasks();
    http.expectOne('/api/tracks/shared?page=1&limit=20').flush(page([]));
    http.expectOne('/api/likes?page=1&limit=20').flush(page([]));
    await flushMicrotasks();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pas encore de prise');
  });
});
