import { TestBed } from '@angular/core/testing';
import { LoaderComponent } from './loader';

describe('LoaderComponent', () => {
  it("affiche l'étoile et annonce le texte aux lecteurs d'écran", () => {
    const fixture = TestBed.createComponent(LoaderComponent);
    fixture.componentRef.setInput('label', 'Chargement de vos pistes…');
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.getAttribute('role')).toBe('status');
    expect(host.querySelector('app-khatam svg')).not.toBeNull();
    expect(host.textContent).toContain('Chargement de vos pistes…');
  });
});
