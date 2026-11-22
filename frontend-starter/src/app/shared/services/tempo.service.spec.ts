import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { TempoService } from './tempo.service';

describe('TempoService (tempo des pistes)', () => {
  let tempo: TempoService;
  let http: HttpTestingController;
  const blob = new Blob(['son']);

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    tempo = TestBed.inject(TempoService);
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).currentUser.set({ id: 'moi', name: 'Moi', email: 'moi@example.com', createdAt: '' });
  });
  afterEach(() => http.verify());

  it('tempo déjà connu : aucune analyse, aucun appel API', async () => {
    const analyze = vi.spyOn(tempo, 'analyze');
    expect(await tempo.ensure({ id: 't1', bpm: 88 }, blob)).toBe(88);
    expect(analyze).not.toHaveBeenCalled();
    expect(tempo.bpmOf('t1')).toBe(88);
  });

  it('ma piste sans tempo : analyse puis PATCH /api/tracks/:id/bpm', async () => {
    vi.spyOn(tempo, 'analyze').mockResolvedValue(124);
    expect(await tempo.ensure({ id: 't1', ownerId: 'moi' }, blob)).toBe(124);
    const request = http.expectOne('/api/tracks/t1/bpm');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ bpm: 124 });
    request.flush({ id: 't1', bpm: 124 });
    expect(tempo.bpmOf('t1')).toBe(124);
  });

  it('piste d’un autre : tempo gardé en mémoire, pas enregistré', async () => {
    vi.spyOn(tempo, 'analyze').mockResolvedValue(74);
    expect(await tempo.ensure({ id: 't2', ownerId: 'quelqu-un' }, blob)).toBe(74);
    http.expectNone('/api/tracks/t2/bpm');
    expect(tempo.bpmOf('t2')).toBe(74);
  });

  it('une seule analyse par piste, et un échec de décodage ne casse rien', async () => {
    const analyze = vi.spyOn(tempo, 'analyze').mockRejectedValueOnce(new Error('format')).mockResolvedValue(96);
    expect(await tempo.ensure({ id: 't3' }, blob)).toBeNull();
    expect(await tempo.ensure({ id: 't3' }, blob)).toBe(96);
    expect(await tempo.ensure({ id: 't3' }, blob)).toBe(96);
    expect(analyze).toHaveBeenCalledTimes(2);
  });
});
