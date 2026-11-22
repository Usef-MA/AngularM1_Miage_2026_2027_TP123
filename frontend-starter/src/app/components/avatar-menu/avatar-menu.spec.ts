import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { AvatarMenuComponent } from './avatar-menu';

describe('AvatarMenuComponent (profil sur l’avatar)', () => {
  function create() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(AuthService).currentUser.set({ id: 'u1', name: 'youssef', email: 'y@x.fr', createdAt: '' });
    const fixture = TestBed.createComponent(AvatarMenuComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    document.body.appendChild(el);
    return { fixture, el, trigger: el.querySelector<HTMLButtonElement>('.me')! };
  }

  it('initiale dans l’arche, menu fermé au départ', () => {
    const { el, trigger } = create();
    expect(el.querySelector('.arch')!.textContent!.trim()).toBe('Y');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('[role="menu"]')).toBeNull();
  });

  it('ouvre « Profil » et « Déconnexion » ; Déconnexion émet logout', () => {
    const { fixture, el, trigger } = create();
    const logout = vi.fn();
    fixture.componentInstance.logout.subscribe(logout);
    trigger.click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const items = [...el.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    expect(items.map((i) => i.textContent!.trim())).toEqual(['Profil', 'Déconnexion']);
    expect(items[0].getAttribute('href')).toBe('/profil');
    items[1].click();
    fixture.detectChanges();
    expect(logout).toHaveBeenCalledOnce();
    expect(el.querySelector('[role="menu"]')).toBeNull();
  });

  it('Échap ou un clic ailleurs ferme le menu', () => {
    const { fixture, el, trigger } = create();
    trigger.click();
    fixture.detectChanges();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(el.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    trigger.click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(el.querySelector('[role="menu"]')).toBeNull();
  });
});
