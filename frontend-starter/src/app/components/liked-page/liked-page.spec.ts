import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LikeService } from '../../shared/services/like.service';
import { LikedPageComponent } from './liked-page';

const liked = (id: string, title: string) => ({
  id, title, ownerId: 'o', ownerName: 'Sanaa', likedAt: '', createdAt: '', originalName: '', mimeType: '', size: 1, bpm: 82,
});

describe('LikedPageComponent (Bibliothèque > Aimées)', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('affiche les pistes aimées du compte, avec propriétaire et tempo, et « Voir plus »', () => {
    const fixture = TestBed.createComponent(LikedPageComponent);
    http.expectOne('/api/likes?page=1&limit=20').flush({ items: [liked('a', 'Taliouine')], page: 1, limit: 20, total: 21, pages: 2 });
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.tile-title')!.textContent).toContain('Taliouine');
    expect(el.querySelector('.tile-meta')!.textContent).toContain('Sanaa · 82 BPM');
    el.querySelector<HTMLButtonElement>('.lib-more button')!.click();
    http.expectOne('/api/likes?page=2&limit=20').flush({ items: [liked('b', 'Krakeb')], page: 2, limit: 20, total: 21, pages: 2 });
    fixture.detectChanges();
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.querySelector('.lib-more')).toBeNull();
  });

  it('une piste « désaimée » disparaît de la liste', () => {
    const likes = TestBed.inject(LikeService);
    const fixture = TestBed.createComponent(LikedPageComponent);
    TestBed.tick(); // premier passage de l'effet du service (pas de jeton dans ce test)
    likes.liked.set(new Set(['a', 'b']));
    likes.loaded.set(true);
    http.expectOne('/api/likes?page=1&limit=20').flush({ items: [liked('a', 'A'), liked('b', 'B')], page: 1, limit: 20, total: 2, pages: 1 });
    fixture.detectChanges();
    likes.liked.set(new Set(['b']));
    fixture.detectChanges();
    expect([...fixture.nativeElement.querySelectorAll('.tile-title')].map((n: Element) => n.textContent!.trim())).toEqual(['B']);
  });

  it('aucune piste : message d’aide', () => {
    const fixture = TestBed.createComponent(LikedPageComponent);
    http.expectOne('/api/likes?page=1&limit=20').flush({ items: [], page: 1, limit: 20, total: 0, pages: 1 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucune piste aimée');
  });
});
