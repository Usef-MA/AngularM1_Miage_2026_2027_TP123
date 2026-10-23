import { Injectable, signal } from '@angular/core';
import { computeWaveform, levelFromSamples, spectrumBars } from '../utils/audio-analysis';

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
  /** Un analyseur par canal (gauche, droite) pour les vu-mètres. */
  meters: [AnalyserNode, AnalyserNode];
  /** Analyseur des fréquences pour le spectre. */
  spectrum: AnalyserNode;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Moteur audio de l'application (Mission 2 du mini-projet).
 *
 * Il garde un seul élément <audio> pour toute l'application et le branche
 * sur la WebAudio API :
 *
 *   <audio> → graves → médiums → aigus → balance → volume → haut-parleurs
 *                                                          ├→ séparateur G/D → 2 analyseurs (vu-mètres)
 *                                                          └→ analyseur (spectre)
 *
 * Les analyseurs « écoutent » le son final, après l'égaliseur et la
 * balance : les visualisations montrent donc l'effet des réglages.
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
  // Tableaux réutilisés à chaque image pour ne pas en recréer 60 fois par seconde.
  private samples?: Float32Array<ArrayBuffer>;
  private frequencies?: Uint8Array<ArrayBuffer>;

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

  /** Niveaux actuels [gauche, droite], entre 0 et 1, pour les vu-mètres. */
  readLevels(): [number, number] {
    if (!this.graph) return [0, 0];
    const samples = (this.samples ??= new Float32Array(this.graph.meters[0].fftSize));
    return this.graph.meters.map((meter) => {
      meter.getFloatTimeDomainData(samples);
      return levelFromSamples(samples);
    }) as [number, number];
  }

  /** Hauteur (entre 0 et 1) de `count` barres de spectre. */
  readSpectrum(count: number): number[] {
    if (!this.graph) return new Array<number>(count).fill(0);
    const analyser = this.graph.spectrum;
    const data = (this.frequencies ??= new Uint8Array(analyser.frequencyBinCount));
    analyser.getByteFrequencyData(data);
    return spectrumBars(data, this.graph.context.sampleRate, count);
  }

  /**
   * Forme d'onde d'une piste : on relit le fichier (déjà en mémoire, l'URL
   * pointe vers un Blob local), on le décode en échantillons, puis on
   * le résume en `count` valeurs.
   */
  async waveform(url: string, count: number): Promise<number[]> {
    const context = this.connect().context;
    const data = await (await fetch(url)).arrayBuffer();
    const buffer = await context.decodeAudioData(data);
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    return computeWaveform(channels, count);
  }

  /**
   * Construit la chaîne WebAudio au premier chargement seulement :
   * un élément <audio> ne peut être relié qu'à une seule source WebAudio.
   */
  private connect(): Graph {
    if (this.graph) return this.graph;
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

    // Branches de mesure : elles ne vont pas vers les haut-parleurs.
    const splitter = context.createChannelSplitter(2);
    const left = context.createAnalyser();
    const right = context.createAnalyser();
    left.fftSize = right.fftSize = 1024;
    gain.connect(splitter);
    splitter.connect(left, 0);
    splitter.connect(right, 1);

    const spectrum = context.createAnalyser();
    spectrum.fftSize = 4096;
    spectrum.smoothingTimeConstant = 0.8;
    // Plage de volume affichée par le spectre (par défaut -100 à -30 dB,
    // trop étroite : avec une musique forte, toutes les barres saturent).
    spectrum.minDecibels = -90;
    spectrum.maxDecibels = -10;
    gain.connect(spectrum);

    return (this.graph = { context, filters, panner, gain, meters: [left, right], spectrum });
  }
}
