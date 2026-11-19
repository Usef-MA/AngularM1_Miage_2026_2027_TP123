import { afterRenderEffect, Component, effect, ElementRef, inject, input, OnDestroy, viewChild } from '@angular/core';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { drawZellige, zelligeFor } from '../../shared/utils/cover-art';

/** Vitesse de rotation des étoiles pendant la lecture (radians par seconde). */
const SPIN_SPEED = 0.25;
/** Retombée de la respiration à chaque image : monte vite, redescend doucement. */
const PULSE_FALL = 0.06;

/**
 * Pochette « zellige » d'une piste. Le composant prend la taille que lui
 * donne son parent (CSS) et dessine le carreau à la résolution réelle de
 * l'écran. Il redessine si la graine change ou si sa taille change.
 *
 * Avec `live`, la pochette « vit » pendant la lecture : ses étoiles
 * respirent avec le volume mesuré par les vu-mètres du moteur audio et
 * tournent doucement.
 */
@Component({
  selector: 'app-cover',
  template: '<canvas #canvas aria-hidden="true"></canvas>',
  styles: `
    :host { display: block; position: relative; overflow: hidden; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  `,
})
export class CoverComponent implements OnDestroy {
  private readonly engine = inject(AudioEngineService);

  /** Identifiant de la piste : il détermine le motif et les couleurs. */
  readonly seed = input.required<string>();
  /** Assombrit le bas du carreau pour un titre écrit par-dessus. */
  readonly scrim = input(true);
  /** Pochette de la piste en cours : elle s'anime pendant la lecture. */
  readonly live = input(false);
  /** Pochette de l'écran plein écran : la seule qui reste animée quand il est ouvert. */
  readonly immersive = input(false);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private observer?: ResizeObserver;
  private frame = 0;
  private pulse = 0;
  private spin = 0;
  private last = 0;

  constructor() {
    afterRenderEffect(() => this.draw(this.seed(), this.scrim()));
    // Animation seulement si la pochette est « vivante » ET que la musique joue.
    effect(() => {
      const hidden = this.engine.immersive() && !this.immersive();
      if (this.live() && this.engine.playing() && !hidden) this.start();
      else this.stop();
    });
  }

  draw(seed: string, scrim: boolean): void {
    const canvas = this.canvas().nativeElement;
    this.watchSize(canvas);
    const context = canvas.getContext('2d');
    if (!context) return;
    const size = Math.max(1, Math.round(canvas.clientWidth * (window.devicePixelRatio || 1)));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    drawZellige(context, size, zelligeFor(seed), scrim, this.pulse, this.spin);
  }

  /** Une image d'animation : volume moyen G/D → respiration, temps écoulé → rotation. */
  tick(now: number): void {
    const [left, right] = this.engine.readLevels();
    this.pulse = Math.max((left + right) / 2, this.pulse - PULSE_FALL);
    if (this.last) this.spin += ((now - this.last) / 1000) * SPIN_SPEED;
    this.last = now;
    this.draw(this.seed(), this.scrim());
  }

  ngOnDestroy(): void {
    this.stop();
    this.observer?.disconnect();
  }

  private start(): void {
    if (this.frame) return;
    const loop = (now: number) => {
      this.tick(now);
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** En pause, les étoiles reviennent au repos mais gardent leur angle. */
  private stop(): void {
    if (!this.frame) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.last = 0;
    this.pulse = 0;
    this.draw(this.seed(), this.scrim());
  }

  /** Une grille qui change de colonnes redimensionne la pochette : on redessine net. */
  private watchSize(canvas: HTMLCanvasElement): void {
    if (this.observer || typeof ResizeObserver === 'undefined') return;
    let width = canvas.clientWidth;
    this.observer = new ResizeObserver(() => {
      if (canvas.clientWidth === width) return;
      width = canvas.clientWidth;
      this.draw(this.seed(), this.scrim());
    });
    this.observer.observe(canvas);
  }
}
