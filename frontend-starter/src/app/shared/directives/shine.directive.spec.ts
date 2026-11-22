import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SHINE_TILT, ShineDirective } from './shine.directive';

@Component({
  imports: [ShineDirective],
  template: '<div appShine style="position: relative"></div>',
})
class HostComponent {}

describe('ShineDirective (reflet d’émail)', () => {
  function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('div');
    // jsdom ne calcule pas la mise en page : on fixe la boîte de l'élément.
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 200, height: 100 } as DOMRect);
    const move = (clientX: number, clientY: number) => {
      const event = new Event('pointermove') as PointerEvent;
      Object.assign(event, { clientX, clientY });
      el.dispatchEvent(event);
    };
    return { el, move };
  }

  it('ajoute la classe .shine', () => {
    expect(setup().el.classList).toContain('shine');
  });

  it('place la lumière sous le pointeur', () => {
    const { el, move } = setup();
    move(150, 75); // 25 % en largeur, 25 % en hauteur
    expect(el.style.getPropertyValue('--gx')).toBe('25%');
    expect(el.style.getPropertyValue('--gy')).toBe('25%');
  });

  it("incline vers le pointeur, au maximum de ±5°, et revient à plat en sortant", () => {
    const { el, move } = setup();
    move(300, 50); // coin haut droit
    expect(el.style.getPropertyValue('--ry')).toBe(`${SHINE_TILT.toFixed(2)}deg`);
    expect(el.style.getPropertyValue('--rx')).toBe(`${SHINE_TILT.toFixed(2)}deg`);
    move(9999, 9999); // hors de l'élément : valeurs bornées
    expect(el.style.getPropertyValue('--gx')).toBe('100%');
    el.dispatchEvent(new Event('pointerleave'));
    expect(el.style.getPropertyValue('--rx')).toBe('0deg');
    expect(el.style.getPropertyValue('--ry')).toBe('0deg');
  });
});
