import { TestBed } from '@angular/core/testing';
import { LikeButtonComponent } from './like-button';

describe('LikeButtonComponent (M2)', () => {
  beforeEach(() => localStorage.clear());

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

    vi.advanceTimersByTime(600);
    fixture.detectChanges();
    expect(button.classList).not.toContain('pop'); // l'éclat ne rejoue pas
    expect(button.classList).toContain('on');
    vi.useRealTimers();
  });
});
