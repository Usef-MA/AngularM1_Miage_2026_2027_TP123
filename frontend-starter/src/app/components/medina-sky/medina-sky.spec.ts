import { TestBed } from '@angular/core/testing';
import { MedinaSkyComponent } from './medina-sky';

describe('MedinaSkyComponent (ciel de l\'Accueil)', () => {
  function sky(hour: number) {
    const fixture = TestBed.createComponent(MedinaSkyComponent);
    fixture.componentRef.setInput('hour', hour);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('la nuit : étoiles, lune et fenêtres allumées', () => {
    const el = sky(23);
    expect(el.getAttribute('data-phase')).toBe('nuit');
    expect(el.querySelectorAll('.star').length).toBeGreaterThan(20);
    expect(el.querySelector('.body.moon')).not.toBeNull();
    expect(el.querySelectorAll('svg rect[rx="1"]').length).toBeGreaterThan(5);
  });

  it('à midi : soleil, pas d\'étoiles ni de fenêtres allumées', () => {
    const el = sky(12);
    expect(el.getAttribute('data-phase')).toBe('jour');
    expect(el.querySelectorAll('.star').length).toBe(0);
    expect(el.querySelector('.body.moon')).toBeNull();
    expect(el.querySelectorAll('svg rect[rx="1"]').length).toBe(0);
  });
});
