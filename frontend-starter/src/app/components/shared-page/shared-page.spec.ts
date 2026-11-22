import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SharedPageComponent } from './shared-page';

describe('SharedPageComponent (Bibliothèque > Partagées avec moi)', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('liste les pistes partagées par les amis, avec leur nom', () => {
    const fixture = TestBed.createComponent(SharedPageComponent);
    http.expectOne('/api/tracks/shared?page=1&limit=20').flush({
      items: [{ id: 's1', title: 'Nuit à Fès', ownerId: 'o', ownerName: 'Sanaa', isPublic: false, createdAt: '2026-11-22T10:00:00Z', originalName: '', mimeType: '', size: 1 }],
      page: 1, limit: 20, total: 1, pages: 1,
    });
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.tile-title')!.textContent).toContain('Nuit à Fès');
    expect(el.querySelector('.tile-meta')!.textContent).toContain('Sanaa · 22 Nov');
  });

  it('erreur de l’API : message visible', () => {
    const fixture = TestBed.createComponent(SharedPageComponent);
    http.expectOne('/api/tracks/shared?page=1&limit=20').flush({}, { status: 500, statusText: 'Erreur' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Impossible');
  });
});
