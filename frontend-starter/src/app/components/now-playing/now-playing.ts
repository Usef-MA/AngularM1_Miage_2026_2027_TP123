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
  untracked,
  viewChild,
} from '@angular/core';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { backdropMode, createBackdropState, drawBackdrop, setTargets, stepBackdrop } from '../../shared/utils/backdrop';
import { tileCover } from '../../shared/utils/cover-tiles';
import { PlayIconComponent } from '../play-icon/play-icon';
import { LikeButtonComponent } from '../like-button/like-button';
import { CoverComponent } from '../cover/cover';
import { formatTime } from '../audio-player/format-time';

/**
 * Écran « En lecture » en plein écran (Mission 8, refait pour Dar Sout).
 *
 * La pochette, découpée en arche, au-dessus d'un fond F3 « Selon le tempo » :
 * dunes sous 90 BPM, anneaux de qalam à partir de 90 BPM. Le fond avance au
 * tempo du morceau, respire avec les basses et prend les couleurs de la pochette.
 * C'est une boîte de dialogue : le focus va sur « Fermer » à l'ouverture.
 */
@Component({
  selector: 'app-now-playing',
  imports: [CoverComponent, PlayIconComponent, LikeButtonComponent],
  templateUrl: './now-playing.html',
  styleUrl: './now-playing.css',
  host: {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'En lecture',
    '[attr.data-mode]': 'mode()',
    '(document:keydown.escape)': 'closed.emit()',
    '(window:resize)': 'resize()',
  },
})
export class NowPlayingComponent implements OnDestroy {
  readonly engine = inject(AudioEngineService);

  readonly title = input('');
  readonly seed = input('');
  /** Tempo du morceau (null tant qu'il n'est pas connu : qalam). */
  readonly bpm = input<number | null>(null);
  readonly closed = output<void>();

  readonly formatTime = formatTime;
  readonly progress = computed(() => {
    const duration = this.engine.duration();
    return duration ? (100 * this.engine.currentTime()) / duration : 0;
  });
  readonly mode = computed(() => backdropMode(this.bpm()));
  /** Les 3 émaux de la pochette : couleurs du fond. */
  readonly colors = computed(() => tileCover(this.title()).colors.map((color) => color.hex));

  // Pas « required » : les effets peuvent s'exécuter avant que la vue existe.
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('backdrop');
  private readonly arch = viewChild<ElementRef<HTMLElement>>('arch');
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('close');
  private readonly reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  private readonly state = createBackdropState();
  private frame = 0;
  private last = 0;
  private first = true;
  private dpr = 1;

  constructor() {
    // Les pochettes cachées sous l'écran arrêtent de s'animer pendant qu'il est ouvert.
    this.engine.immersive.set(true);
    afterNextRender(() => {
      this.closeButton().nativeElement.focus();
      this.resize();
    });
    // Nouveau morceau : nouvelles couleurs (transition de ~1,5 s si le fond est animé).
    effect(() => {
      const colors = this.colors();
      this.state.bpm = this.bpm();
      untracked(() => {
        setTargets(this.state, colors, this.first || this.reduced || !this.frame);
        this.first = false;
        if (!this.frame) this.paint();
      });
    });
    // Le fond ne s'anime que pendant la lecture (et jamais si l'on a demandé moins d'animations).
    effect(() => {
      const playing = this.engine.playing();
      untracked(() => (playing && !this.reduced ? this.start() : this.stop()));
    });
  }

  value(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  /** Une image : basses et forme d'onde → respiration et anneaux, temps → phase (en battements). */
  tick(now: number): void {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    const live = this.engine.readBackdrop(this.state.freq, this.state.wave);
    stepBackdrop(this.state, dt, live);
    this.paint();
  }

  /** Taille du canvas (densité limitée à 2) et centre de la pochette, recalculés au redimensionnement. */
  resize(): void {
    const canvas = this.canvas()?.nativeElement;
    if (!canvas) return;
    this.dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * this.dpr);
    const height = Math.round(canvas.clientHeight * this.dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const box = this.arch()?.nativeElement.getBoundingClientRect();
    const origin = canvas.getBoundingClientRect();
    this.state.cx = box ? (box.left + box.width / 2 - origin.left) * this.dpr : 0;
    this.state.cy = box ? (box.top + box.height * 0.55 - origin.top) * this.dpr : 0;
    this.paint();
  }

  paint(): void {
    const canvas = this.canvas()?.nativeElement;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !canvas.width || !canvas.height) return;
    drawBackdrop(context, canvas.width, canvas.height, this.state, this.dpr);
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

  /** En pause : on arrête la boucle, le fond reste affiché, immobile. */
  private stop(): void {
    if (!this.frame) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.last = 0;
    this.state.pulse = 0;
    this.paint();
  }
}
