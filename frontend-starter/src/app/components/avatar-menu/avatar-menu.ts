import { Component, computed, ElementRef, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { initialOf } from '../../shared/navigation';

/**
 * Le profil est sur l'avatar (A1) : un bouton avec l'initiale dans une
 * petite arche, qui ouvre un menu « Profil » / « Déconnexion ».
 * Fermé par Échap, par un clic ailleurs, ou après un choix.
 */
@Component({
  selector: 'app-avatar-menu',
  imports: [RouterLink],
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'close(true)',
  },
  template: `
    <button
      #trigger
      type="button"
      class="me"
      (click)="open.set(!open())"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      aria-controls="avatar-menu"
      [attr.aria-label]="'Compte de ' + (name() || 'l’utilisateur')"
    >
      <span class="arch" aria-hidden="true">{{ initial() }}</span>
      <span class="name">{{ name() }}</span>
    </button>
    @if (open()) {
      <div id="avatar-menu" class="menu" role="menu">
        <a role="menuitem" routerLink="/profil" (click)="close()">Profil</a>
        <button role="menuitem" type="button" class="plain" (click)="close(); logout.emit()">Déconnexion</button>
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: block; }
    .me {
      display: flex; align-items: center; gap: 0.6rem; width: 100%;
      padding: 0.35rem 0.5rem; font-size: 0.9rem; font-weight: 500;
      color: var(--text); background: transparent; border-radius: var(--radius-sm); justify-content: flex-start;
    }
    .me:hover:not(:disabled) { background: var(--hover); }
    .me:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
    .arch {
      display: grid; place-items: center; flex: none; width: 28px; height: 32px; padding-top: 4px;
      font-size: 0.85rem; font-weight: 700; color: var(--on-acc); background: var(--acc);
      border-radius: 999px 999px 4px 4px;
    }
    .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .menu {
      position: absolute; z-index: 30; left: 0; bottom: calc(100% + 0.4rem); display: grid; min-width: 180px;
      padding: 0.35rem; background: var(--surface); border: 1px solid var(--separator);
      border-radius: var(--radius); box-shadow: var(--shadow); animation: pop 0.25s var(--ease);
    }
    .menu a, .menu button {
      display: block; padding: 0.5rem 0.7rem; font-size: 0.9rem; font-weight: 500; text-align: left;
      color: var(--text); background: transparent; border-radius: var(--radius-sm); justify-content: flex-start;
    }
    .menu a:hover, .menu button:hover:not(:disabled) { text-decoration: none; background: var(--hover); }
    :host(.top) .menu { left: auto; right: 0; bottom: auto; top: calc(100% + 0.4rem); }
    :host(.top) .name { display: none; }
    @keyframes pop { from { opacity: 0; transform: translateY(4px); } }
    @media (prefers-reduced-motion: reduce) { .menu { animation: none; } }
  `,
})
export class AvatarMenuComponent {
  private readonly auth = inject(AuthService);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly logout = output<void>();
  readonly open = signal(false);
  readonly name = computed(() => this.auth.currentUser()?.name ?? '');
  readonly initial = computed(() => initialOf(this.name()));

  close(focusTrigger = false): void {
    if (!this.open()) return;
    this.open.set(false);
    if (focusTrigger) this.host.nativeElement.querySelector('.me')?.focus();
  }

  onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
