import { TestBed } from '@angular/core/testing';
import { LockupComponent } from './lockup';

describe('LockupComponent (logo horizontal Dar Sout)', () => {
  it('affiche l’icône, le nom et دار الصوت en arabe', () => {
    const fixture = TestBed.createComponent(LockupComponent);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('.name')?.textContent).toBe('Dar Sout');
    const ar = host.querySelector('.ar')!;
    expect(ar.textContent).toBe('دار الصوت');
    expect(ar.getAttribute('lang')).toBe('ar');
    expect(host.querySelector('app-logo-mark')?.classList).toContain('filled');
  });

  it('version inversée : icône sans fond (tinted)', () => {
    const fixture = TestBed.createComponent(LockupComponent);
    fixture.componentRef.setInput('inverted', true);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.classList).toContain('inverted');
    expect(host.querySelector('app-logo-mark')?.classList).toContain('tinted');
  });
});
