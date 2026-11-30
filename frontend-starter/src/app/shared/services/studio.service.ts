import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { TrackService } from './track.service';
import { computeWaveform } from '../utils/audio-analysis';
import { distortionCurve, makeupGain, micConstraints, pickRecordingType } from '../utils/amp';
import { playInstrument, riadImpulse } from '../utils/moroccan-synth';
import { RHYTHMS } from '../utils/rhythms';
import {
  COUNT_IN,
  countInBeat,
  echoTime,
  encodeWav,
  exportFormat,
  FxStep,
  fxSchedule,
  mixLength,
  PercSettings,
  percHits,
  Selection,
  voiceStart,
  VoiceFx,
  wetAt,
} from '../utils/studio-mix';

/** Réglages du mix choisis dans la page. */
export interface MixSettings {
  instruVolume: number;
  voiceVolume: number;
  /** -1 (gauche) à 1 (droite). */
  voicePan: number;
  /** Décalage de la voix en secondes (négatif = plus tôt, pour rattraper le retard du micro). */
  offset: number;
  fx: VoiceFx;
  scope: 'all' | 'selection';
  selection: Selection | null;
  bpm: number | null;
  /** 3ᵉ piste : un rythme de la Table par-dessus l'instru. */
  percs: PercSettings;
}

export type StudioState = 'loading' | 'ready' | 'countdown' | 'recording' | 'error';

/** Nombre de barres des formes d'onde affichées. */
const BARS = 220;

/**
 * Studio v2 (rendu) : une petite session d'enregistrement, avec son propre
 * AudioContext (le lecteur du bas n'est pas touché).
 *
 * Enregistrement : l'instru sort dans le casque / les haut-parleurs, le micro
 * est enregistré SEUL (pas le mélange), avec l'annulation d'écho du navigateur.
 * Après : deux pistes (instru, voix) qu'on mélange avec les effets choisis.
 *
 *   instru ─→ volume ────────────────────────────────────────────┐
 *   percus (rythme de la Table, au tempo) ─→ volume ──────────────┤
 *   voix ─→ volume ─→ panoramique ─┬→ sec (dosage 1 - effets) ────┤
 *                                  └→ ampli → radio → effets ─┬→ direct ─┤→ sortie
 *                                                             ├→ écho ───┤
 *                                                             └→ réverb ─┘
 *
 * Le même graphe sert à l'écoute (AudioContext) et à l'export (OfflineAudioContext).
 */
@Injectable({ providedIn: 'root' })
export class StudioService {
  private readonly tracks = inject(TrackService);

  readonly state = signal<StudioState>('loading');
  readonly error = signal('');
  readonly instruWave = signal<number[]>([]);
  readonly voiceWave = signal<number[]>([]);
  readonly instruDuration = signal(0);
  readonly voiceDuration = signal(0);
  readonly playing = signal(false);
  /** Position de lecture dans le mix, en secondes. */
  readonly position = signal(0);
  /** Temps restant du décompte (4, 3, 2, 1). */
  readonly countdown = signal(0);
  /** S'entendre dans le casque pendant l'enregistrement (coupé par défaut : sinon larsen). */
  readonly monitoring = signal(false);
  /** Guitare branchée sur une carte son : on coupe l'annulation d'écho. */
  readonly guitarInput = signal(false);
  readonly micReady = signal(false);
  readonly inputLevel = signal(0);
  /**
   * Où placer la prise dans le mix, mesuré à l'enregistrement : le micro a été
   * lancé un peu avant l'instru, et le son met du temps à sortir des haut-parleurs
   * puis à revenir par le micro. Négatif = la voix est avancée d'autant.
   */
  readonly measuredOffset = signal(0);

  private ctx?: AudioContext;
  private instru?: AudioBuffer;
  private voice?: AudioBuffer;
  private impulse?: AudioBuffer;
  private stream?: MediaStream;
  private micSource?: MediaStreamAudioSourceNode;
  private micMonitor?: GainNode;
  private micMeter?: AnalyserNode;
  private recorder?: MediaRecorder;
  private running: AudioScheduledSourceNode[] = [];
  /** Bus des percus en cours : on le débranche pour faire taire les coups déjà programmés. */
  private buses: AudioNode[] = [];
  private startedAt = 0;
  private startedFrom = 0;
  private frame = 0;
  private stopAt = 0;
  private loadId = 0;

  /** Charge et décode l'instru choisie. */
  async load(trackId: string): Promise<void> {
    const id = ++this.loadId;
    this.stop();
    this.voice = undefined;
    this.voiceWave.set([]);
    this.voiceDuration.set(0);
    this.state.set('loading');
    this.error.set('');
    try {
      const blob = await firstValueFrom(this.tracks.audio(trackId));
      const buffer = await this.context().decodeAudioData(await blob.arrayBuffer());
      if (id !== this.loadId) return;
      this.instru = buffer;
      this.instruDuration.set(buffer.duration);
      this.instruWave.set(computeWaveform(channels(buffer), BARS));
      this.state.set('ready');
      console.log('[Studio] Instru chargée', trackId, buffer.duration.toFixed(1), 's');
    } catch (error) {
      console.error('[Studio] Instru illisible', error);
      this.state.set('error');
      this.error.set("Impossible de charger cette instru. Réessaie ou choisis-en une autre.");
    }
  }

  get hasVoice(): boolean {
    return !!this.voice;
  }

  /** Demande le micro (voix : annulation d'écho ; guitare : son brut). */
  async enableMic(): Promise<boolean> {
    if (this.stream) return true;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(this.guitarInput() ? 'clean' : 'voice') });
      const ctx = this.context();
      this.micSource = ctx.createMediaStreamSource(this.stream);
      this.micMonitor = ctx.createGain();
      this.micMonitor.gain.value = this.monitoring() ? 1 : 0;
      this.micMeter = ctx.createAnalyser();
      this.micMeter.fftSize = 1024;
      this.micSource.connect(this.micMeter);
      this.micSource.connect(this.micMonitor).connect(ctx.destination);
      this.micReady.set(true);
      return true;
    } catch (error) {
      console.error('[Studio] Micro indisponible', error);
      this.error.set(
        (error as DOMException)?.name === 'NotAllowedError'
          ? 'Accès au micro refusé : autorise-le dans les réglages du navigateur.'
          : 'Aucun micro trouvé.',
      );
      return false;
    }
  }

  setMonitoring(on: boolean): void {
    this.monitoring.set(on);
    if (this.micMonitor) this.micMonitor.gain.value = on ? 1 : 0;
  }

  /** Change le type d'entrée : on rouvrira le micro avec les bons réglages. */
  setGuitarInput(on: boolean): void {
    if (on === this.guitarInput()) return;
    this.guitarInput.set(on);
    this.releaseMic();
  }

  /**
   * Décompte (4 clics au tempo), puis l'instru démarre au début et le micro
   * s'enregistre. La prise remplace l'ancienne.
   */
  async record(settings: MixSettings): Promise<void> {
    console.log('[Studio] Enregistrement demandé', this.state());
    if (!this.instru || this.state() !== 'ready') return;
    if (!(await this.enableMic())) return;
    console.log('[Studio] Micro prêt');
    const type = pickRecordingType((t) => MediaRecorder.isTypeSupported(t));
    if (!type) {
      this.error.set("Ce navigateur ne sait pas enregistrer l'audio.");
      return;
    }
    this.stop();
    const ctx = this.context();
    await ctx.resume();
    console.log('[Studio] Décompte', ctx.state);
    const beat = countInBeat(settings.bpm);
    const start = ctx.currentTime + 0.1 + beat * 4;
    // Décompte à la darbouka : doum – tek – tek – doum.
    const countBus = ctx.createGain();
    countBus.gain.value = 0.8;
    countBus.connect(ctx.destination);
    COUNT_IN.forEach((b, i) => playInstrument(ctx, countBus, b.id, ctx.currentTime + 0.1 + beat * i));
    this.buses = [countBus];
    this.state.set('countdown');
    for (let n = 4; n > 0; n--) {
      this.countdown.set(n);
      await wait(beat * 1000);
      if (this.state() !== 'countdown') return; // annulé
    }
    this.countdown.set(0);

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(this.stream!, { mimeType: type });
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = async () => {
      try {
        const blob = new Blob(chunks, { type: type.split(';')[0] });
        const voice = await ctx.decodeAudioData(await blob.arrayBuffer());
        this.voice = voice;
        this.voiceDuration.set(voice.duration);
        this.voiceWave.set(computeWaveform(channels(voice), BARS));
        console.log('[Studio] Prise enregistrée', voice.duration.toFixed(1), 's');
      } catch (error) {
        console.error('[Studio] Prise illisible', error);
        this.error.set("La prise n'a pas pu être lue. Réessaie.");
      }
      this.state.set('ready');
    };
    this.recorder = recorder;
    // Instru seule pendant l'enregistrement (on n'entend pas l'ancienne prise).
    const source = ctx.createBufferSource();
    source.buffer = this.instru;
    const gain = ctx.createGain();
    gain.gain.value = settings.instruVolume;
    source.connect(gain).connect(ctx.destination);
    source.start(start);
    // Les percus jouent aussi pendant la prise (dans le casque), sans être enregistrées.
    this.schedulePercs(ctx, ctx.destination, settings, start, 0, this.instru.duration);
    source.onended = () => this.state() === 'recording' && this.stopRecording();
    this.running = [source];
    const recordedAt = ctx.currentTime;
    recorder.start();
    const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    this.measuredOffset.set(Math.round((recordedAt - start - latency) * 1000) / 1000);
    this.startedAt = start;
    this.startedFrom = 0;
    this.playing.set(true);
    this.state.set('recording');
    this.tick();
  }

  stopRecording(): void {
    if (this.state() === 'countdown') {
      this.stopSources();
      this.state.set('ready');
      this.countdown.set(0);
      return;
    }
    if (this.state() !== 'recording') return;
    this.stopSources();
    this.recorder?.stop();
  }

  /** Écoute le mix depuis `from` secondes. */
  async play(settings: MixSettings, from = this.position()): Promise<void> {
    if (!this.instru || this.state() !== 'ready') return;
    this.stopSources();
    const ctx = this.context();
    await ctx.resume();
    const end = this.instruDuration();
    if (from >= end - 0.05) from = 0;
    const t0 = ctx.currentTime + 0.05;
    this.running = this.build(ctx, settings, t0, from);
    this.startedAt = t0;
    this.startedFrom = from;
    this.stopAt = end;
    this.playing.set(true);
    this.tick();
  }

  pause(): void {
    if (!this.playing() || this.state() === 'recording') return;
    this.stopSources();
  }

  seek(seconds: number, settings: MixSettings): void {
    const at = Math.max(0, Math.min(this.instruDuration(), seconds));
    this.position.set(at);
    if (this.playing() && this.state() === 'ready') void this.play(settings, at);
  }

  /** Calcule le mix final hors temps réel et le renvoie en WAV. */
  async render(settings: MixSettings): Promise<Blob> {
    if (!this.instru) throw new Error('Pas d\'instru');
    const seconds = mixLength(this.instru.duration, this.voice?.duration ?? 0, settings.offset);
    const { channels: count, sampleRate } = exportFormat(seconds);
    const offline = new OfflineAudioContext(count, Math.ceil(seconds * sampleRate), sampleRate);
    this.build(offline, settings, 0, 0);
    const rendered = await offline.startRendering();
    return new Blob([encodeWav(channels(rendered), sampleRate)], { type: 'audio/wav' });
  }

  /** Lit le niveau du micro (0 à 1) pour le vu-mètre. */
  readInput(): number {
    if (!this.micMeter) return 0;
    const data = new Float32Array(this.micMeter.fftSize);
    this.micMeter.getFloatTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += v * v;
    return Math.min(1, Math.sqrt(sum / data.length) * 4);
  }

  /** On quitte la page : tout s'arrête et le micro est rendu. */
  close(): void {
    this.loadId++;
    if (this.state() === 'recording') this.recorder?.stop();
    this.stop();
    this.releaseMic();
    this.instru = undefined;
    this.voice = undefined;
    this.instruWave.set([]);
    this.voiceWave.set([]);
    this.position.set(0);
    this.state.set('loading');
  }

  stop(): void {
    this.stopSources();
    this.position.set(0);
  }

  private releaseMic(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.micSource?.disconnect();
    this.micMonitor?.disconnect();
    this.stream = undefined;
    this.micSource = undefined;
    this.micReady.set(false);
  }

  private stopSources(): void {
    cancelAnimationFrame(this.frame);
    for (const bus of this.buses) bus.disconnect();
    this.buses = [];
    for (const s of this.running) {
      s.onended = null;
      try {
        s.stop();
      } catch {
        /* déjà arrêtée */
      }
    }
    this.running = [];
    if (this.playing() && this.ctx) this.position.set(this.now());
    this.playing.set(false);
  }

  private now(): number {
    if (!this.ctx) return 0;
    return Math.max(0, this.startedFrom + this.ctx.currentTime - this.startedAt);
  }

  private tick(): void {
    cancelAnimationFrame(this.frame);
    const loop = () => {
      const now = this.now();
      this.position.set(Math.min(now, this.instruDuration()));
      this.inputLevel.set(this.state() === 'recording' || this.state() === 'countdown' ? this.readInput() : 0);
      if (this.state() !== 'recording' && this.stopAt && now >= this.stopAt) {
        this.stopSources();
        this.position.set(0);
        return;
      }
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** Construit le graphe du mix dans `ctx` et lance les sources à `t0`, depuis `from` secondes. */
  private build(ctx: BaseAudioContext, s: MixSettings, t0: number, from: number): AudioScheduledSourceNode[] {
    const out = ctx.createDynamicsCompressor(); // évite la saturation quand voix + instru sont forts
    out.threshold.value = -6;
    out.ratio.value = 4;
    out.connect(ctx.destination);
    const sources: AudioScheduledSourceNode[] = [];

    const instru = ctx.createBufferSource();
    instru.buffer = this.instru!;
    const instruGain = ctx.createGain();
    instruGain.gain.value = s.instruVolume;
    instru.connect(instruGain).connect(out);
    instru.start(t0, from);
    sources.push(instru);
    this.schedulePercs(ctx, out, s, t0, from, this.instru!.duration);

    if (!this.voice) return sources;
    const voice = ctx.createBufferSource();
    voice.buffer = this.voice;
    const level = ctx.createGain();
    level.gain.value = s.voiceVolume;
    const pan = ctx.createStereoPanner();
    pan.pan.value = s.voicePan;
    voice.connect(level).connect(pan);

    // Branche sèche et branche avec effets, dosées dans le temps (sélection).
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    pan.connect(dry).connect(out);
    let fxIn: AudioNode = pan;
    if (s.fx.drive > 0) {
      const drive = ctx.createGain();
      drive.gain.value = 1 + s.fx.drive * 20;
      const shaper = ctx.createWaveShaper();
      shaper.curve = distortionCurve(s.fx.drive);
      shaper.oversample = '4x';
      const makeup = ctx.createGain();
      makeup.gain.value = makeupGain(s.fx.drive);
      fxIn.connect(drive).connect(shaper).connect(makeup);
      fxIn = makeup;
    }
    if (s.fx.radio) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      band.Q.value = 1.1;
      fxIn.connect(band);
      fxIn = band;
    }
    fxIn.connect(wet);
    wet.connect(out); // la voix traitée elle-même
    if (s.fx.echo > 0) {
      const delay = ctx.createDelay(2);
      delay.delayTime.value = echoTime(s.bpm);
      const feedback = ctx.createGain();
      feedback.gain.value = 0.25 + s.fx.echo * 0.4;
      const send = ctx.createGain();
      send.gain.value = s.fx.echo;
      wet.connect(send).connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(out);
    }
    if (s.fx.reverb > 0) {
      const convolver = ctx.createConvolver();
      convolver.buffer = this.reverbBuffer(ctx);
      const send = ctx.createGain();
      send.gain.value = s.fx.reverb * 1.2;
      wet.connect(send).connect(convolver).connect(out);
    }

    const steps: FxStep[] = fxSchedule(s.scope, s.selection);
    const startWet = wetAt(steps, from);
    wet.gain.setValueAtTime(startWet, t0);
    dry.gain.setValueAtTime(1 - startWet, t0);
    for (const step of steps) {
      if (step.time <= from) continue;
      const at = t0 + step.time - from;
      // Petit fondu de 20 ms pour éviter un « clic » au changement.
      wet.gain.setTargetAtTime(step.wet, at, 0.02);
      dry.gain.setTargetAtTime(1 - step.wet, at, 0.02);
    }

    const { delay, at } = voiceStart(from, s.offset);
    if (at < this.voice.duration) {
      voice.start(t0 + delay, at);
      sources.push(voice);
    }
    return sources;
  }

  private reverbBuffer(ctx: BaseAudioContext): AudioBuffer {
    if (this.impulse && this.impulse.sampleRate === ctx.sampleRate) return this.impulse;
    const [l, r] = riadImpulse(ctx.sampleRate, 2.2, 3);
    const buffer = ctx.createBuffer(2, l.length, ctx.sampleRate);
    buffer.copyToChannel(l, 0);
    buffer.copyToChannel(r, 1);
    if (ctx === this.ctx) this.impulse = buffer;
    return buffer;
  }

  /**
   * Programme les coups du rythme choisi entre `from` et `to` (temps du mix),
   * à partir de l'heure `t0` du contexte, dans un bus qu'on peut débrancher.
   */
  private schedulePercs(ctx: BaseAudioContext, out: AudioNode, s: MixSettings, t0: number, from: number, to: number): void {
    const rhythm = RHYTHMS.find((r) => r.id === s.percs.rhythm);
    if (!rhythm || !s.bpm || s.percs.volume <= 0) return;
    const bus = ctx.createGain();
    bus.gain.value = s.percs.volume;
    bus.connect(out);
    for (const hit of percHits(rhythm, s.bpm, from, to, s.percs.offset)) playInstrument(ctx, bus, hit.id, t0 + hit.time - from);
    if (ctx === this.ctx) this.buses.push(bus);
  }

  private context(): AudioContext {
    return (this.ctx ??= new AudioContext({ latencyHint: 'interactive' }));
  }
}

function channels(buffer: AudioBuffer): Float32Array[] {
  return Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
