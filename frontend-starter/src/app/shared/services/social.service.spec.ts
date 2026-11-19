import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SocialService } from './social.service';

describe('SocialService', () => {
  let service: SocialService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SocialService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('searchUsers() envoie q sans espaces autour', () => {
    service.searchUsers('  kar ').subscribe();
    const r = http.expectOne((req) => req.url === '/api/users/search');
    expect(r.request.params.get('q')).toBe('kar');
    r.flush([]);
  });

  it('invite / accept / remove utilisent les bonnes routes', () => {
    service.invite('u2').subscribe();
    const invite = http.expectOne('/api/friends/requests');
    expect(invite.request.method).toBe('POST');
    expect(invite.request.body).toEqual({ userId: 'u2' });
    invite.flush({ id: 'f1', status: 'pending' });

    service.accept('f1').subscribe();
    expect(http.expectOne('/api/friends/requests/f1/accept').request.method).toBe('POST');

    service.remove('u2').subscribe();
    expect(http.expectOne('/api/friends/u2').request.method).toBe('DELETE');
  });

  it('setShares() remplace la liste (PUT) ; [] arrête le partage', () => {
    service.setShares('t1', []).subscribe();
    const r = http.expectOne('/api/tracks/t1/shares');
    expect(r.request.method).toBe('PUT');
    expect(r.request.body).toEqual({ userIds: [] });
    r.flush({ id: 't1', sharedWith: [] });
  });

  it('commentaires : lecture, ajout avec la position, suppression', () => {
    service.comments('t1').subscribe();
    http.expectOne('/api/tracks/t1/comments').flush([]);
    service.addComment('t1', 92.4, 'Bend faux').subscribe();
    const add = http.expectOne((r) => r.url === '/api/tracks/t1/comments' && r.method === 'POST');
    expect(add.request.body).toEqual({ time: 92.4, text: 'Bend faux' });
    add.flush({});
    service.deleteComment('c1').subscribe();
    expect(http.expectOne('/api/comments/c1').request.method).toBe('DELETE');
  });

  it('feed() et sharedWithMe()', () => {
    service.feed(10).subscribe();
    expect(http.expectOne((r) => r.url === '/api/feed').request.params.get('limit')).toBe('10');
    service.sharedWithMe(2).subscribe();
    expect(http.expectOne((r) => r.url === '/api/tracks/shared').request.params.get('page')).toBe('2');
  });
});
