import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LIKES_STORAGE_KEY, LikeService, readLegacyLikes } from './like.service';
import { AuthService } from './auth.service';

describe('LikeService (J’aime dans le compte)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  /** Connecte un faux compte et répond à la relecture des « J'aime ». */
  async function login(ids: string[]): Promise<LikeService> {
    const likes = TestBed.inject(LikeService);
    TestBed.inject(AuthService).token.set('jwt');
    TestBed.tick();
    await Promise.resolve();
    http.expectOne('/api/likes/ids').flush(ids);
    await Promise.resolve();
    return likes;
  }

  it('sans connexion : aucune requête, aucune piste aimée', () => {
    const likes = TestBed.inject(LikeService);
    TestBed.tick();
    expect(likes.liked().size).toBe(0);
    expect(likes.loaded()).toBe(false);
  });

  it('à la connexion, relit les pistes aimées du compte', async () => {
    const likes = await login(['a', 'b']);
    expect(likes.isLiked('a')).toBe(true);
    expect(likes.loaded()).toBe(true);
  });

  it('aimer : étoile pleine tout de suite, puis PUT /api/tracks/:id/like', async () => {
    const likes = await login([]);
    expect(likes.toggle('t1')).toBe(true);
    expect(likes.isLiked('t1')).toBe(true);
    const req = http.expectOne('/api/tracks/t1/like');
    expect(req.request.method).toBe('PUT');
    req.flush({ trackId: 't1', liked: true });
    expect(likes.isLiked('t1')).toBe(true);
  });

  it('ne plus aimer : DELETE /api/tracks/:id/like', async () => {
    const likes = await login(['t1']);
    expect(likes.toggle('t1')).toBe(false);
    const req = http.expectOne('/api/tracks/t1/like');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(likes.isLiked('t1')).toBe(false);
  });

  it('API en erreur : l’étoile revient à son état précédent', async () => {
    const likes = await login([]);
    likes.toggle('t1');
    http.expectOne('/api/tracks/t1/like').flush({ message: 'Piste inconnue' }, { status: 404, statusText: 'Not Found' });
    expect(likes.isLiked('t1')).toBe(false);
  });

  it('déconnexion : les « J’aime » sont oubliés', async () => {
    const likes = await login(['a']);
    TestBed.inject(AuthService).token.set(null);
    TestBed.tick();
    expect(likes.liked().size).toBe(0);
    expect(likes.loaded()).toBe(false);
  });

  it('pistes aimées : GET /api/likes avec la pagination', () => {
    const likes = TestBed.inject(LikeService);
    let total = 0;
    likes.likedTracks(2, 10).subscribe((page) => (total = page.total));
    http.expectOne('/api/likes?page=2&limit=10').flush({ items: [], page: 2, limit: 10, total: 11, pages: 2 });
    expect(total).toBe(11);
  });

  it('anciens « J’aime » du navigateur : envoyés au compte une fois, puis la clé est effacée', async () => {
    localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(['old1', 'old2']));
    const likes = TestBed.inject(LikeService);
    TestBed.inject(AuthService).token.set('jwt');
    TestBed.tick();
    const puts = http.match((r) => r.method === 'PUT');
    expect(puts.map((r) => r.request.url)).toEqual(['/api/tracks/old1/like', '/api/tracks/old2/like']);
    puts[0].flush({ trackId: 'old1', liked: true });
    puts[1].flush({ message: 'Piste inconnue' }, { status: 404, statusText: 'Not Found' }); // ignorée
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/likes/ids').flush(['old1']);
    await Promise.resolve();
    expect(localStorage.getItem(LIKES_STORAGE_KEY)).toBeNull();
    expect([...likes.liked()]).toEqual(['old1']);
  });

  it('readLegacyLikes : ignore les valeurs abîmées ou illisibles', () => {
    localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(['a', 3, 'b']));
    expect(readLegacyLikes()).toEqual(['a', 'b']);
    localStorage.setItem(LIKES_STORAGE_KEY, '{pas du json');
    expect(readLegacyLikes()).toEqual([]);
  });
});
