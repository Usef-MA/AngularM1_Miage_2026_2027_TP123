import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TrackService } from './track.service';

/**
 * HttpTestingController remplace le vrai réseau : aucune requête ne part,
 * le test inspecte la requête préparée puis fournit lui-même la réponse.
 */
describe('TrackService', () => {
  let service: TrackService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TrackService);
    http = TestBed.inject(HttpTestingController);
  });

  // Échoue si une requête inattendue a été envoyée.
  afterEach(() => http.verify());

  it('list() transmet page et limit à GET /api/tracks', () => {
    const page = { items: [], page: 2, limit: 5, total: 7, pages: 2 };
    let result: unknown;

    service.list(2, 5).subscribe((response) => (result = response));

    const request = http.expectOne((r) => r.url === '/api/tracks');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('5');

    request.flush(page);
    expect(result).toEqual(page);
  });

  it('remove() envoie DELETE /api/tracks/:id', () => {
    let done = false;

    service.remove('abc123').subscribe(() => (done = true));

    const request = http.expectOne('/api/tracks/abc123');
    expect(request.request.method).toBe('DELETE');

    // Le backend répond 204 : aucun corps.
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  // Mini-projet Mission 5
  it('discover() appelle GET /api/tracks/public sans q quand la recherche est vide', () => {
    service.discover('   ', 1, 12).subscribe();
    const request = http.expectOne((r) => r.url === '/api/tracks/public');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.has('q')).toBe(false);
    expect(request.request.params.get('limit')).toBe('12');
    request.flush({ items: [], page: 1, limit: 12, total: 0, pages: 1 });
  });

  it('discover() transmet le texte recherché, sans espaces autour', () => {
    service.discover('  blues ', 2).subscribe();
    const request = http.expectOne((r) => r.url === '/api/tracks/public');
    expect(request.request.params.get('q')).toBe('blues');
    expect(request.request.params.get('page')).toBe('2');
    request.flush({ items: [], page: 2, limit: 12, total: 0, pages: 1 });
  });

  it('setVisibility() envoie PATCH /api/tracks/:id/visibility avec isPublic', () => {
    service.setVisibility('t1', true).subscribe();
    const request = http.expectOne('/api/tracks/t1/visibility');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ isPublic: true });
    request.flush({ id: 't1', isPublic: true });
  });

  it('upload() ajoute basedOn quand la prise vient d’une autre piste (Mission 7)', () => {
    const file = new File(['son'], 'prise.webm', { type: 'audio/webm' });
    service.upload(file, 'Prise', 'base1').subscribe();
    const request = http.expectOne('/api/tracks');
    const body = request.request.body as FormData;
    expect(body.get('basedOn')).toBe('base1');
    request.flush({ id: 't2' });

    service.upload(file, 'Import').subscribe();
    const second = http.expectOne('/api/tracks');
    expect((second.request.body as FormData).has('basedOn')).toBe(false);
    second.flush({ id: 't3' });
  });
});
