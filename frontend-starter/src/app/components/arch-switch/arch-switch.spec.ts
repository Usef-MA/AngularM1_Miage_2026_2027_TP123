import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ArchSwitchComponent } from './arch-switch';

@Component({
  imports: [ArchSwitchComponent],
  template: `<button appArchSwitch [checked]="on()" (click)="on.set(!on())" aria-label="Publique">Publique</button>`,
})
class HostComponent {
  readonly on = signal(false);
}

describe('ArchSwitchComponent (M5)', () => {
  it('est un role="switch" dont aria-checked suit l’état', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.getAttribute('role')).toBe('switch');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-checked')).toBe('false');
    expect(button.querySelector('.handle')).not.toBeNull();

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-checked')).toBe('true');
    expect(button.classList).toContain('on');
  });
});
