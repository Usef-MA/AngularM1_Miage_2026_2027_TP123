import { Injectable, signal } from '@angular/core';

export type Band = 'bass' | 'mid' | 'treble';
export type EqSettings = Record<Band, number>;

/** Limite des réglages de l'égaliseur, en décibels (dB). */
export const EQ_LIMIT = 12;

/**
 * Les 3 bandes de l'égaliseur. Chaque bande est un filtre BiquadFilter :
 * - graves : « lowshelf » monte ou baisse tout ce qui est sous 200 Hz ;
 * - médiums : « peaking » agit en cloche autour de 1 000 Hz (la guitare) ;
 * - aigus : « highshelf » agit sur tout ce qui est au-dessus de 4 000 Hz.
 */
const BANDS: Record<Band, { type: BiquadFilterType; frequency: number }> = {
  bass: { type: 'lowshelf', frequency: 200 },
  mid: { type: 'peaking', frequency: 1000 },
  treble: { type: 'highshelf', frequency: 4000 },
};

const FLAT: EqSettings = { bass: 0, mid: 0, treble: 0 };

/** Les nœuds WebAudio, créés une seule fois. */
interface Graph {
  context: AudioContext;
  filters: Record<Band, BiquadFilterNode>;
  panner: StereoPannerNode;
  gain: GainNode;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Moteur audio de l'application (Mission 2 du mini-projet).
 *
 * Il garde un seul élément <audio> pour toute l'application et le branche
 * sur la WebAudio API :
 *
 *   <audio> → graves → médiums → aigus → balance → volume → haut-parleurs
 *
 * L'élément <audio> s'occupe de lire le fichier (Blob déjà téléchargé avec
 * le JWT, comme au TP3) ; la WebAudio API modifie le son au passage.
 * L'état (lecture, position, réglages) est exposé en signals pour que
 * les composants s'affichent tout seuls quand il change.
 */
@Injectable({ providedIn: 'root' })
export class AudioEngineService {
  readonly playing = signal(false);
  readonly currentTime = signal(0);
  readonly duration = signal(0);
  readonly volume = signal(1);
  /** -1 = tout à gauche, 0 = centre, 1 = tout à droite. */
  readonly balance = signal(0);
  readonly eq = signal<EqSettings>({ ...FLAT });
  /** Vrai si le navigateur n'arrive pas à lire le fichier. */
  readonly error = signal(false);

  private readonly audio = new Audio();
  private graph?: Graph;

  constructor() {
    // Les événements de l'élément <audio> mettent les signals à jour.
    const audio = this.audio;
    audio.addEventListener('play', () => this.playing.set(true));
    audio.addEventListener('pause', () => this.playing.set(false));
    audio.addEventListener('ended', () => this.playing.set(false));
    audio.addEventListener('timeupdate', () => this.currentTime.set(audio.currentTime));
    audio.addEventListener('loadedmetadata', () => this.duration.set(audio.duration));
    // stop() vide la source, ce qui déclenche aussi « error » : on l'ignore.
    audio.addEventListener('error', () => this.error.set(audio.hasAttribute('src')));
  }

  /** Charge une piste (URL d'un Blob) et lance la lecture. */
  load(url: string): void {
    this.connect();
    this.error.set(false);
    this.currentTime.set(0);
    this.duration.set(0);
    this.audio.src = url;
    this.play();
  }

  play(): void {
    // Le navigateur peut mettre l'AudioContext en pause tant que
    // l'utilisateur n'a pas interagi avec la page : on le relance.
    void this.graph?.context.resume();
    this.audio.play().catch((error: unknown) => console.warn('[AudioEngine] Lecture refusée', error));
  }

  pause(): void {
    this.audio.pause();
  }

  toggle(): void {
    if (this.audio.paused) this.play();
    else this.pause();
  }

  /** Se déplace dans la piste (en secondes). */
  seek(time: number): void {
    const target = clamp(time, 0, this.duration() || 0);
    this.audio.currentTime = target;
    this.currentTime.set(target);
  }

  setVolume(value: number): void {
    this.volume.set(clamp(value, 0, 1));
    if (this.graph) this.graph.gain.gain.value = this.volume();
  }

  setBalance(value: number): void {
    this.balance.set(clamp(value, -1, 1));
    if (this.graph) this.graph.panner.pan.value = this.balance();
  }

  /** Règle une bande de l'égaliseur, en dB (entre -12 et +12). */
  setBand(band: Band, decibels: number): void {
    const value = clamp(decibels, -EQ_LIMIT, EQ_LIMIT);
    this.eq.update((eq) => ({ ...eq, [band]: value }));
    if (this.graph) this.graph.filters[band].gain.value = value;
  }

  /** Remet la balance au centre et l'égaliseur à plat. */
  resetStudio(): void {
    this.setBalance(0);
    for (const band of Object.keys(FLAT) as Band[]) this.setBand(band, 0);
  }

  /** Arrête la lecture et oublie la piste (page quittée, piste supprimée). */
  stop(): void {
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.currentTime.set(0);
    this.duration.set(0);
    this.error.set(false);
  }

  /**
   * Construit la chaîne WebAudio au premier chargement seulement :
   * un élément <audio> ne peut être relié qu'à une seule source WebAudio.
   */
  private connect(): void {
    if (this.graph) return;
    const context = new AudioContext();
    const source = context.createMediaElementSource(this.audio);

    const filters = {} as Record<Band, BiquadFilterNode>;
    for (const band of Object.keys(BANDS) as Band[]) {
      const filter = context.createBiquadFilter();
      filter.type = BANDS[band].type;
      filter.frequency.value = BANDS[band].frequency;
      filter.gain.value = this.eq()[band];
      filters[band] = filter;
    }

    const panner = context.createStereoPanner();
    panner.pan.value = this.balance();
    const gain = context.createGain();
    gain.gain.value = this.volume();

    source
      .connect(filters.bass)
      .connect(filters.mid)
      .connect(filters.treble)
      .connect(panner)
      .connect(gain)
      .connect(context.destination);

    this.graph = { context, filters, panner, gain };
  }
}
