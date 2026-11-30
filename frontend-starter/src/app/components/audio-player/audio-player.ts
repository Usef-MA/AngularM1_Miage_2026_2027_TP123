import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ThemeService } from '../../shared/services/theme.service';
import { AudioEngineService, Band, EQ_LIMIT, EqSettings } from '../../shared/services/audio-engine.service';
import { tileCover } from '../../shared/utils/cover-tiles';
import { PlayIconComponent } from '../play-icon/play-icon';
import { LikeButtonComponent } from '../like-button/like-button';
import { starAngle } from '../../shared/utils/khatam';
import { CoverComponent } from '../cover/cover';
import { NowPlayingComponent } from '../now-playing/now-playing';
import { formatTime } from './format-time';
import { formatRate, Loop, MAX_RATE, MIN_RATE, RATE_STEP } from '../../shared/utils/practice';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { RecorderService } from '../../shared/services/recorder.service';
import { TrackService } from '../../shared/services/track.service';
import { Track } from '../../shared/models/track.model';
import { downloadName, saveBlobUrl } from '../../shared/utils/download';
import { AMP_MODELS, AmpModel, takeTitle } from '../../shared/utils/amp';
import { SocialService } from '../../shared/services/social.service';
import { AuthService } from '../../shared/services/auth.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { TrackComment } from '../../shared/models/social.model';

export { formatTime } from './format-time';

/**
 * Préréglages de l'égaliseur pensés pour un guitariste. La guitare se
 * trouve surtout dans les médiums : les baisser laisse de la place pour
 * jouer sa propre partie par-dessus le backing track.
 */
export const PRESETS: { label: string; eq: EqSettings }[] = [
  { label: 'À plat', eq: { bass: 0, mid: 0, treble: 0 } },
  { label: 'Jouer par-dessus', eq: { bass: 2, mid: -8, treble: 0 } },
  { label: 'Guitare en avant', eq: { bass: -2, mid: 5, treble: 2 } },
  { label: 'Plus de basse', eq: { bass: 6, mid: 0, treble: -1 } },
  // Touches marocaines : les graves du guembri (gnaoua), les médiums du violon et du banjo (chaâbi).
  { label: 'Gnaoua', eq: { bass: 7, mid: -2, treble: 1 } },
  { label: 'Chaâbi', eq: { bass: -1, mid: 5, treble: 3 } },
];

/** Nombre de barres de la forme d'onde et du spectre. */
const WAVE_BARS = 110;
const SPECTRUM_BARS = 56;
/** Vitesse de retombée des vu-mètres à chaque image (sinon ils clignotent). */
const METER_FALL = 0.025;

/**
 * Prépare un <canvas> à la bonne taille. Un canvas a deux tailles : celle
 * affichée (CSS) et celle de son dessin (width / height). Sur un écran
 * Retina il y a 2 pixels réels par pixel CSS : on dessine donc 2 fois plus
 * grand pour que ce soit net.
 */
function prepare(canvas: HTMLCanvasElement | undefined) {
  const context = canvas?.getContext('2d');
  if (!canvas || !context) return undefined;
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.clearRect(0, 0, width, height);
  // Les couleurs viennent des variables CSS : le dessin suit le thème clair / sombre.
  const style = getComputedStyle(canvas);
  const color = (name: string) => style.getPropertyValue(name).trim();
  return { context, width, height, ratio, color };
}

/**
 * Lecteur studio (Missions 2 et 3) : barre de lecture fixée en bas de
 * l'écran (forme d'onde cliquable, vu-mètres G / D) et panneau « Studio »
 * (spectre animé, égaliseur 3 bandes, balance).
 * Il ne fait qu'afficher l'état du moteur audio et lui transmettre les
 * actions de l'utilisateur : tout le traitement du son est dans
 * AudioEngineService. On peut donc le réutiliser sur d'autres pages.
 */
@Component({
  selector: 'app-audio-player',
  imports: [CoverComponent, NowPlayingComponent, DecimalPipe, NgTemplateOutlet, PlayIconComponent, LikeButtonComponent],
  templateUrl: './audio-player.html',
  styleUrl: './audio-player.css',
  host: { '(window:resize)': 'redraw()' },
})
export class AudioPlayerComponent implements OnDestroy {
  readonly engine = inject(AudioEngineService);
  readonly recorder = inject(RecorderService);
  /** Studio > Record demande d'ouvrir le panneau Enregistrer. */
  private readonly playback = inject(PlaybackService);
  private readonly tracks = inject(TrackService);

  // ---- Mission 9 : commentaires horodatés ----
  private readonly social = inject(SocialService);
  private readonly auth = inject(AuthService);
  readonly commentsOpen = signal(false);
  readonly comments = signal<TrackComment[]>([]);
  readonly commentText = signal('');
  /** Position notée quand on commence à écrire : le commentaire reste attaché à ce moment. */
  readonly commentTime = signal(0);
  readonly commentError = signal('');
  readonly commentSending = signal(false);

  isMine(comment: TrackComment): boolean {
    return comment.authorId === this.auth.currentUser()?.id;
  }

  /** On note la position au moment où l'on commence à écrire. */
  pinTime(): void {
    if (!this.commentText()) this.commentTime.set(this.engine.currentTime());
  }

  addComment(): void {
    const text = this.commentText().trim();
    const seed = this.seed();
    if (!text || !seed || this.commentSending()) return;
    this.commentSending.set(true);
    this.commentError.set('');
    this.social.addComment(seed, Math.round(this.commentTime() * 10) / 10, text).subscribe({
      next: (comment) => {
        this.comments.update((list) => [...list, comment].sort((a, b) => a.time - b.time));
        this.commentText.set('');
        this.commentSending.set(false);
      },
      error: (error: HttpErrorResponse) => {
        console.error('[AudioPlayer] Commentaire refusé', error);
        this.commentSending.set(false);
        this.commentError.set(error.error?.message ?? "Le commentaire n'a pas pu être envoyé.");
      },
    });
  }

  deleteComment(comment: TrackComment): void {
    this.social.deleteComment(comment.id).subscribe({
      next: () => this.comments.update((list) => list.filter((c) => c.id !== comment.id)),
      error: (error: HttpErrorResponse) => {
        console.error('[AudioPlayer] Suppression du commentaire impossible', error);
        this.commentError.set('Suppression impossible.');
      },
    });
  }

  text(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** Mission 7 : une prise vient d'être envoyée (la page peut recharger sa liste). */
  readonly trackAdded = output<Track>();

  /** URL du Blob à lire ; vide = rien à lire. */
  readonly src = input('');
  readonly title = input('');
  /** Identifiant de la piste : sa pochette zellige et les couleurs du halo. */
  readonly seed = input('');
  /** Dar Sout : tempo du morceau, pour le fond de l'écran En lecture. */
  readonly bpm = input<number | null>(null);
  /** La page est en train de télécharger la piste. */
  readonly loading = input(false);
  /** Erreur de téléchargement à afficher (piste introuvable, réseau…). */
  readonly error = input('');

  readonly studioOpen = signal(false);
  /** Mission 8 : écran « En lecture » en plein écran. */
  readonly nowPlaying = signal(false);

  // ---- Mission 6 : panneau « Pratique » ----
  readonly practiceOpen = signal(false);
  readonly minRate = MIN_RATE;
  readonly maxRate = MAX_RATE;
  readonly rateStep = RATE_STEP;
  readonly ratePresets = [0.5, 0.75, 0.9, 1];
  readonly formatRate = formatRate;
  /** Message si le repère B est refusé (boucle trop courte). */
  readonly loopError = signal('');

  /** Phrase d'aide qui suit les étapes de la boucle. */
  readonly loopStatus = computed(() => {
    const loop = this.engine.loop();
    if (loop) {
      const laps = this.engine.laps();
      return `Boucle ${formatTime(loop.start)} → ${formatTime(loop.end)}` + (laps ? ` · ${laps} ${laps > 1 ? 'tours' : 'tour'}` : '');
    }
    const a = this.engine.markA();
    if (a !== null) return `A posé à ${formatTime(a)}. Laisse jouer jusqu'à la fin du passage, puis B.`;
    return 'Pose A au début du passage, puis B à la fin : il tournera en boucle.';
  });

  /** Rendu : vrai pendant la préparation du téléchargement (évite le double clic). */
  readonly downloading = signal(false);

  /**
   * Télécharge la piste en cours. L'audio est déjà dans le navigateur (URL de blob
   * chargée avec le jeton), donc pas de nouvel appel au serveur : on relit juste
   * son type pour donner la bonne extension au fichier.
   */
  async download(): Promise<void> {
    const src = this.src();
    if (!src || this.downloading()) return;
    this.downloading.set(true);
    try {
      let type = '';
      try {
        type = (await (await fetch(src)).blob()).type;
      } catch {
        // Type inconnu : le fichier est quand même téléchargé, sans extension.
      }
      saveBlobUrl(src, downloadName(this.title(), type));
    } finally {
      this.downloading.set(false);
    }
  }

  /** Ouvre un panneau (Studio, Pratique ou Enregistrer) et ferme les autres. */
  togglePanel(panel: 'studio' | 'practice' | 'record' | 'comments'): void {
    const studio = panel === 'studio' && !this.studioOpen();
    const practice = panel === 'practice' && !this.practiceOpen();
    const record = panel === 'record' && !this.recordOpen();
    const comments = panel === 'comments' && !this.commentsOpen();
    this.studioOpen.set(studio);
    this.practiceOpen.set(practice);
    this.recordOpen.set(record);
    this.commentsOpen.set(comments);
  }

  // ---- Mission 7 : panneau « Enregistrer » ----
  readonly recordOpen = signal(false);
  readonly ampModels = Object.entries(AMP_MODELS).map(([id, model]) => ({ id: id as AmpModel, label: model.label }));
  readonly uploadingTake = signal(false);
  readonly takeProgress = signal(0);
  readonly takeMessage = signal('');
  readonly takeError = signal('');
  private readonly inputMeter = viewChild<ElementRef<HTMLElement>>('inputMeter');
  private inputFrame = 0;

  /** Envoie la prise comme nouvelle piste (privée), liée à la piste en cours. */
  uploadTake(): void {
    const file = this.recorder.takeFile();
    if (!file || this.uploadingTake()) return;
    const title = takeTitle(this.title());
    this.uploadingTake.set(true);
    this.takeError.set('');
    this.takeMessage.set('');
    this.tracks.upload(file, title, this.seed() || undefined).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.takeProgress.set(Math.round((100 * event.loaded) / event.total));
        } else if (event.type === HttpEventType.Response && event.body) {
          this.uploadingTake.set(false);
          this.recorder.discard();
          this.takeMessage.set(`« ${event.body.title} » est dans ta Bibliothèque, onglet Mes prises (privée).`);
          this.trackAdded.emit(event.body);
        }
      },
      error: (error: HttpErrorResponse) => {
        console.error('[AudioPlayer] Envoi de la prise impossible', error);
        this.uploadingTake.set(false);
        this.takeError.set(error.error?.message ?? "L'envoi de la prise a échoué, réessaie.");
      },
    });
  }

  /** Vu-mètre de la guitare : tourne tant que le micro est actif et le panneau ouvert. */
  private startInputMeter(): void {
    if (this.inputFrame) return;
    const tick = () => {
      this.inputMeter()?.nativeElement.style.setProperty('--level', String(this.recorder.readInputLevel()));
      this.inputFrame = requestAnimationFrame(tick);
    };
    this.inputFrame = requestAnimationFrame(tick);
  }

  private stopInputMeter(): void {
    cancelAnimationFrame(this.inputFrame);
    this.inputFrame = 0;
  }

  markB(): void {
    this.loopError.set(this.engine.setMarkB() ? '' : 'Boucle trop courte : au moins 1 seconde entre A et B.');
  }

  markA(): void {
    this.loopError.set('');
    this.engine.setMarkA();
  }

  /** Vitesse à 100 %, boucle effacée, entraîneur coupé. */
  resetPractice(): void {
    this.engine.setRate(1);
    this.engine.clearLoop();
    this.engine.setTrainer(false);
    this.loopError.set('');
  }

  checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
  readonly eqLimit = EQ_LIMIT;
  readonly bands: { id: Band; label: string; hint: string }[] = [
    { id: 'bass', label: 'Graves', hint: '200 Hz' },
    { id: 'mid', label: 'Médiums', hint: '1 kHz' },
    { id: 'treble', label: 'Aigus', hint: '4 kHz' },
  ];

  readonly presets = PRESETS;

  /** Préréglage qui correspond aux réglages actuels, s'il y en a un. */
  readonly activePreset = computed(() => {
    const eq = this.engine.eq();
    return PRESETS.find((p) => p.eq.bass === eq.bass && p.eq.mid === eq.mid && p.eq.treble === eq.treble)?.label;
  });

  /** Position de lecture en pourcentage, pour colorer la barre de progression. */
  readonly progress = computed(() => {
    const duration = this.engine.duration();
    return duration ? (100 * this.engine.currentTime()) / duration : 0;
  });

  readonly formatTime = formatTime;
  /** M4 : angle de l'étoile des curseurs (volume, égaliseur, balance). */
  readonly starAngle = starAngle;

  /**
   * Halo derrière le lecteur, fait des trois émaux de la pochette de la piste
   * (comme Apple Music avec la pochette d'album). Vide sans piste.
   */
  readonly glow = computed(() => {
    if (!this.seed()) return '';
    const [a, b, c] = tileCover(this.title()).colors.map((color) => color.hex);
    return (
      `radial-gradient(circle at 12% 50%, ${a}, transparent 55%), ` +
      `radial-gradient(circle at 55% 40%, ${b}, transparent 55%), ` +
      `radial-gradient(circle at 92% 60%, ${c}, transparent 50%)`
    );
  });

  /** Valeurs de la forme d'onde ; null tant que la piste n'est pas analysée. */
  readonly waveform = signal<number[] | null>(null);

  private readonly waveCanvas = viewChild<ElementRef<HTMLCanvasElement>>('wave');
  private readonly spectrumCanvas = viewChild<ElementRef<HTMLCanvasElement>>('spectrum');
  private readonly meterLeft = viewChild<ElementRef<HTMLElement>>('meterLeft');
  private readonly meterRight = viewChild<ElementRef<HTMLElement>>('meterRight');

  /** Change quand la fenêtre est redimensionnée ou le thème modifié : redessine. */
  private readonly layout = signal(0);
  private readonly theme = inject(ThemeService);

  private frame = 0;
  private levels: [number, number] = [0, 0];

  constructor() {
    // Studio > Record : « Poser ma voix » ouvre le panneau Enregistrer.
    effect(() => {
      if (!this.playback.recordPending()) return;
      untracked(() => {
        this.playback.recordPending.set(false);
        if (!this.recordOpen()) this.togglePanel('record');
      });
    });
    // À chaque nouvelle URL, le moteur charge la piste ; URL vide = arrêt.
    effect(() => {
      const src = this.src();
      this.waveform.set(null);
      if (!src) {
        this.engine.stop();
        return;
      }
      this.engine.load(src);
      this.engine
        .waveform(src, WAVE_BARS)
        // On ignore le résultat si une autre piste a été lancée entre-temps.
        .then((waveform) => {
          if (this.src() === src) this.waveform.set(waveform);
        })
        .catch((error: unknown) => console.warn('[AudioPlayer] Forme d\'onde indisponible', error));
    });

    // Les animations ne tournent que pendant la lecture (économie de CPU).
    effect(() => {
      if (this.engine.playing()) this.startLoop();
      else this.stopLoop();
    });

    // La forme d'onde est redessinée après l'affichage, quand la position,
    // les valeurs ou la taille changent.
    afterRenderEffect(() => {
      this.layout();
      this.drawWave(this.waveform(), this.progress() / 100, this.engine.loop(), this.engine.markA(), this.engine.duration(), this.comments());
    });

    // Les canvas lisent les variables CSS : on redessine quand le thème affiché change.
    effect(() => {
      this.theme.resolved();
      untracked(() => this.redraw());
    });

    // Mission 9 : commentaires de la piste en cours.
    effect(() => {
      const seed = this.seed();
      this.comments.set([]);
      this.commentError.set('');
      if (!seed) return;
      this.social.comments(seed).subscribe({
        next: (comments) => {
          if (this.seed() === seed) this.comments.set(comments);
        },
        error: (error: HttpErrorResponse) => console.warn('[AudioPlayer] Commentaires indisponibles', error),
      });
    });

    effect(() => {
      const live = this.recordOpen() && ['ready', 'recording'].includes(this.recorder.state());
      if (live) this.startInputMeter();
      else this.stopInputMeter();
    });
  }

  redraw(): void {
    this.layout.update((n) => n + 1);
  }

  /** Valeur numérique d'un <input type="range"> au moment d'un événement. */
  value(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  applyPreset(eq: EqSettings): void {
    for (const band of this.bands) this.engine.setBand(band.id, eq[band.id]);
  }

  formatDb(value: number): string {
    return `${value > 0 ? '+' : ''}${value} dB`;
  }

  formatBalance(value: number): string {
    if (Math.abs(value) < 0.01) return 'Centre';
    return `${Math.round(Math.abs(value) * 100)} % ${value < 0 ? 'G' : 'D'}`;
  }

  ngOnDestroy(): void {
    // On quitte la page : la musique s'arrête avec le lecteur.
    this.stopLoop();
    this.stopInputMeter();
    this.recorder.disable();
    this.engine.stop();
  }

  /** Boucle d'animation : environ 60 images par seconde, synchronisée avec l'écran. */
  private startLoop(): void {
    if (this.frame) return;
    const tick = () => {
      this.drawMeters(this.engine.readLevels());
      if (this.studioOpen()) this.drawSpectrum(this.engine.readSpectrum(SPECTRUM_BARS));
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.levels = [0, 0];
    this.drawMeters([0, 0]);
    this.drawSpectrum(new Array<number>(SPECTRUM_BARS).fill(0));
  }

  /** Vu-mètres : monte tout de suite, redescend doucement. */
  private drawMeters([left, right]: [number, number]): void {
    this.levels = [Math.max(left, this.levels[0] - METER_FALL), Math.max(right, this.levels[1] - METER_FALL)];
    this.meterLeft()?.nativeElement.style.setProperty('--level', String(this.levels[0]));
    this.meterRight()?.nativeElement.style.setProperty('--level', String(this.levels[1]));
  }

  /**
   * Forme d'onde : barres verticales symétriques, la partie écoutée en couleur.
   * Mission 6 : la boucle A-B est surlignée, avec un trait à A et à B.
   */
  private drawWave(
    waveform: number[] | null,
    played: number,
    loop: Loop | null,
    markA: number | null,
    duration: number,
    comments: TrackComment[] = [],
  ): void {
    const canvas = prepare(this.waveCanvas()?.nativeElement);
    if (!canvas) return;
    const { context, width, height, ratio, color } = canvas;
    const values = waveform ?? new Array<number>(WAVE_BARS).fill(0);
    const step = width / values.length;
    const barWidth = Math.max(ratio, step - ratio);
    const accent = color('--accent');
    const rest = color('--fill-strong');

    if (duration > 0) {
      const x = (time: number) => (time / duration) * width;
      context.fillStyle = accent;
      if (loop) {
        context.globalAlpha = 0.14;
        context.beginPath();
        context.roundRect(x(loop.start), 0, x(loop.end) - x(loop.start), height, 3 * ratio);
        context.fill();
        context.globalAlpha = 1;
      }
      for (const mark of loop ? [loop.start, loop.end] : markA !== null ? [markA] : []) {
        context.fillRect(x(mark) - ratio, 0, 2 * ratio, height);
      }
    }

    values.forEach((value, i) => {
      const barHeight = Math.max(2 * ratio, value * height);
      context.fillStyle = (i + 0.5) / values.length <= played ? accent : rest;
      context.beginPath();
      context.roundRect(i * step, (height - barHeight) / 2, barWidth, barHeight, barWidth / 2);
      context.fill();
    });

    // Mission 9 : un petit losange en haut de la forme d'onde à chaque commentaire.
    if (duration > 0) {
      context.fillStyle = color('--terracotta') || accent;
      const size = 3 * ratio;
      for (const comment of comments) {
        const x = (comment.time / duration) * width;
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x + size, size);
        context.lineTo(x, 2 * size);
        context.lineTo(x - size, size);
        context.closePath();
        context.fill();
      }
    }
  }

  /** Spectre : une barre par groupe de fréquences, des graves (gauche) aux aigus (droite). */
  private drawSpectrum(bars: number[]): void {
    const canvas = prepare(this.spectrumCanvas()?.nativeElement);
    if (!canvas) return;
    const { context, width, height, ratio, color } = canvas;
    const step = width / bars.length;
    const barWidth = step - 2 * ratio;
    context.fillStyle = color('--accent');

    bars.forEach((value, i) => {
      const barHeight = Math.max(2 * ratio, value * height);
      // Les barres hautes sont plus opaques : l'œil suit mieux le relief.
      context.globalAlpha = 0.35 + 0.65 * value;
      context.beginPath();
      context.roundRect(i * step + ratio, height - barHeight, barWidth, barHeight, [2 * ratio, 2 * ratio, 0, 0]);
      context.fill();
    });
    context.globalAlpha = 1;
  }
}
