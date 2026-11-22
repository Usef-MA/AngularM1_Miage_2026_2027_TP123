import { afterRenderEffect, Component, computed, effect, ElementRef, inject, input, OnDestroy, viewChild } from '@angular/core';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { drawTileCover, tileCover } from '../../shared/utils/cover-tiles';

/** Retombée de la respiration à chaque image : monte vite, redescend doucement. */
const PULSE_FALL = 0.06;

/**
 * Pochette « carreaux de zellige » (C2b) d'une piste, tirée de son titre.
 * Le composant prend la taille que lui donne son parent (CSS) et dessine à
 * la résolution réelle de l'écran. Il redessine si le titre ou la taille change.
 *
 * Avec `live`, la pochette « vit » pendant la lecture : ses quarts de cercle
 * respirent avec le volume mesuré par les vu-mètres du moteur audio.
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

  /** Titre de la piste : il détermine les carreaux et leurs couleurs. */
  readonly seed = input.required<string>();
  /** Les 3 émaux de la pochette (réutilisés par le halo du lecteur et l'écran En lecture). */
  readonly cover = computed(() => tileCover(this.seed()));
  readonly colors = computed(() => this.cover().colors);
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
    drawTileCover(context, size, seed === this.seed() ? this.cover() : tileCover(seed), scrim, this.pulse);
  }

  /** Une image d'animation : volume moyen G/D → respiration. */
  tick(_now: number): void {
    const [left, right] = this.engine.readLevels();
    this.pulse = Math.max((left + right) / 2, this.pulse - PULSE_FALL);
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

  /** En pause, les carreaux reviennent au repos. */
  private stop(): void {
    if (!this.frame) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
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
