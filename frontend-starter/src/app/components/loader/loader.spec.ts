import { TestBed } from '@angular/core/testing';
import { LoaderComponent } from './loader';

describe('LoaderComponent', () => {
  it("affiche le logo animé et annonce le texte aux lecteurs d'écran", () => {
    const fixture = TestBed.createComponent(LoaderComponent);
    fixture.componentRef.setInput('label', 'Chargement de vos pistes…');
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.getAttribute('role')).toBe('status');
    expect(host.querySelectorAll('app-logo-mark svg rect.bar').length).toBe(3);
    expect(host.textContent).toContain('Chargement de vos pistes…');
  });
});
