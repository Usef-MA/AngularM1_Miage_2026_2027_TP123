import {
  afterNextRender,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  viewChild,
} from '@angular/core';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { drawLantern, LanternTheme, lanternThemeFor, lanternResolution, makeStarSprite, WARM_LANTERN } from '../../shared/utils/lantern';
import { zelligeFor } from '../../shared/utils/cover-art';
import { CoverComponent } from '../cover/cover';
import { formatTime } from '../audio-player/format-time';

/** Vitesse de rotation de la lanterne (radians par seconde). */
const ROTATION_SPEED = 0.05;
/** Retombée de la lumière à chaque image : elle s'allume vite et s'éteint doucement. */
const LIGHT_FALL = 0.03;

/**
 * Mission 8 — écran « En lecture » en plein écran.
 * La pochette zellige vivante au centre, dans la lumière d'une lanterne
 * ajourée qui pulse avec la musique. Échap ou le bouton « Fermer » le ferme.
 * C'est une boîte de dialogue : le focus va sur « Fermer » à l'ouverture.
 */
@Component({
  selector: 'app-now-playing',
  imports: [CoverComponent],
  templateUrl: './now-playing.html',
  styleUrl: './now-playing.css',
  host: {
    '[style.background]': 'theme().room',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'En lecture',
    '(document:keydown.escape)': 'closed.emit()',
    '(window:resize)': 'paint()',
  },
})
export class NowPlayingComponent implements OnDestroy {
  readonly engine = inject(AudioEngineService);

  readonly title = input('');
  readonly seed = input('');
  readonly closed = output<void>();

  readonly formatTime = formatTime;
  readonly progress = computed(() => {
    const duration = this.engine.duration();
    return duration ? (100 * this.engine.currentTime()) / duration : 0;
  });

  // Pas « required » : l'effet de couleur peut s'exécuter avant que la vue existe.
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('lantern');
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('close');
  private frame = 0;
  /** Couleurs de la pièce, tirées de la pochette zellige du morceau. */
  readonly theme = computed<LanternTheme>(() => (this.seed() ? lanternThemeFor(zelligeFor(this.seed()).palette) : WARM_LANTERN));
  /** L'étoile de lumière, redessinée seulement quand le morceau (donc la couleur) change. */
  private readonly sprite = computed(() => makeStarSprite(document, this.theme().light));
  private light = 0;
  private rotation = 0;
  private last = 0;

  constructor() {
    // Les pochettes cachées sous l'écran arrêtent de s'animer pendant qu'il est ouvert.
    this.engine.immersive.set(true);
    afterNextRender(() => {
      this.closeButton().nativeElement.focus();
      this.paint();
    });
    // Nouveau morceau : on repeint tout de suite avec ses couleurs.
    effect(() => {
      this.theme();
      this.paint();
    });
    // La lanterne ne s'anime que pendant la lecture ; en pause, elle reste allumée, immobile.
    effect(() => {
      if (this.engine.playing()) this.start();
      else this.stop();
    });
  }

  value(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  /** Une image : volume moyen G/D → lumière, temps écoulé → rotation. */
  tick(now: number): void {
    const [left, right] = this.engine.readLevels();
    this.light = Math.max((left + right) / 2, this.light - LIGHT_FALL);
    if (this.last) this.rotation += ((now - this.last) / 1000) * ROTATION_SPEED;
    this.last = now;
    this.paint();
  }

  paint(): void {
    const canvas = this.canvas()?.nativeElement;
    const context = canvas?.getContext('2d');
    if (!canvas) return;
    if (!context) return;
    // Basse résolution volontaire : de la lumière floue, agrandie par le navigateur.
    const { width, height } = lanternResolution(canvas.clientWidth, canvas.clientHeight);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    drawLantern(context, width, height, this.light, this.rotation, this.sprite(), this.theme());
  }

  ngOnDestroy(): void {
    this.engine.immersive.set(false);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private start(): void {
    if (this.frame) return;
    const loop = (now: number) => {
      this.tick(now);
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  private stop(): void {
    if (!this.frame) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.last = 0;
    this.light = 0;
    this.paint();
  }
}
