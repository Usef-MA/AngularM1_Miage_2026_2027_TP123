import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../shared/services/auth.service';
import { ProfilePageComponent } from './profile-page';

describe('ProfilePageComponent', () => {
  const user = { id: 'u1', name: 'Youssef', email: 'demo@example.com', createdAt: '2026-09-17T12:00:00.000Z' };
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
  });

  it('pré-remplit le champ « Nouveau nom » avec le nom de l\'utilisateur connecté', () => {
    auth.currentUser.set(user);

    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls.name.value).toBe('Youssef');
  });

  it('n\'écrase pas un nom que l\'utilisateur est en train de taper', () => {
    const fixture = TestBed.createComponent(ProfilePageComponent);
    const name = fixture.componentInstance.form.controls.name;
    name.setValue('Nouveau nom');
    name.markAsDirty();

    auth.currentUser.set(user);
    fixture.detectChanges();

    expect(name.value).toBe('Nouveau nom');
  });

  it('Apparence : cliquer sur « Sombre » force le thème sombre', () => {
    auth.currentUser.set(user);
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    const buttons = [...fixture.nativeElement.querySelectorAll('.segmented button')] as HTMLButtonElement[];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Auto', 'Clair', 'Sombre']);
    expect(buttons[0].getAttribute('aria-checked')).toBe('true');

    buttons[2].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.theme.preference()).toBe('dark');
    expect(buttons[2].getAttribute('aria-checked')).toBe('true');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    fixture.componentInstance.theme.set('auto');
    TestBed.tick();
  });
});
