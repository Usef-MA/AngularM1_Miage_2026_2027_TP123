import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LikeButtonComponent } from './like-button';

describe('LikeButtonComponent (M2)', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('aime au clic : étoile pleine, éclat de 8 losanges, aria-pressed', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(LikeButtonComponent);
    fixture.componentRef.setInput('trackId', 't1');
    fixture.componentRef.setInput('title', 'Estrellas');
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('J’aime Estrellas');
    expect(button.querySelectorAll('.spark').length).toBe(8);

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.classList).toContain('pop');
    expect(button.getAttribute('aria-label')).toBe('Ne plus aimer Estrellas');
    // Le « J'aime » part dans le compte.
    const req = http.expectOne('/api/tracks/t1/like');
    expect(req.request.method).toBe('PUT');
    req.flush({ trackId: 't1', liked: true });

    vi.advanceTimersByTime(600);
    fixture.detectChanges();
    expect(button.classList).not.toContain('pop'); // l'éclat ne rejoue pas
    expect(button.classList).toContain('on');
    vi.useRealTimers();
  });

  it('refus de l’API : l’étoile se vide à nouveau', () => {
    const fixture = TestBed.createComponent(LikeButtonComponent);
    fixture.componentRef.setInput('trackId', 't2');
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    http.expectOne('/api/tracks/t2/like').flush({ message: 'Piste inconnue' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });
});
