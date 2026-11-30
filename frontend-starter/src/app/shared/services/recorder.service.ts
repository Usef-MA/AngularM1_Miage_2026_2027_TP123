import { inject, Injectable, signal } from '@angular/core';
import { AudioEngineService } from './audio-engine.service';
import {
  AMP_MODELS,
  AmpModel,
  AmpSettings,
  baseType,
  distortionCurve,
  isGuitarModel,
  makeupGain,
  micConstraints,
  pickRecordingType,
  takeFileName,
  toneFrequency,
} from '../utils/amp';
import { levelFromSamples } from '../utils/audio-analysis';

/**
 * États de l'enregistreur :
 * idle (micro coupé) → asking (autorisation demandée) → ready (micro + ampli
 * actifs) → recording → recorded (prise à écouter / envoyer) ; error si le
 * micro est refusé ou absent.
 */
export type RecorderState = 'idle' | 'asking' | 'ready' | 'recording' | 'recorded' | 'error';

/** Les nœuds WebAudio de l'ampli, créés quand on active le micro. */
interface AmpGraph {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  drive: GainNode;
  shaper: WaveShaperNode;
  tone: BiquadFilterNode;
  cabLow: BiquadFilterNode;
  cabHigh: BiquadFilterNode;
  level: GainNode;
  monitor: GainNode;
  meter: AnalyserNode;
  mix: MediaStreamAudioDestinationNode;
}

/**
 * Mission 7 — « Jouer par-dessus » : enregistre la guitare (micro ou carte
 * son) par-dessus la piste en cours, à travers un simulateur d'ampli.
 *
 *   micro → drive → saturation → tonalité → baffle → volume ─┬→ retour casque (monitor)
 *                                                             ├→ vu-mètre d'entrée
 *                                                             └→ mélange ─→ MediaRecorder
 *   musique (sortie du moteur audio) ────────────────────────────┘
 *
 * La prise contient donc la musique ET la guitare, prête à être partagée.
 */
@Injectable({ providedIn: 'root' })
export class RecorderService {
  private readonly engine = inject(AudioEngineService);

  readonly state = signal<RecorderState>('idle');
  readonly error = signal('');
  /** Rendu : la voix par défaut (micro propre), l'ampli guitare est une option. */
  readonly model = signal<AmpModel>('voice');
  readonly settings = signal<AmpSettings>({ ...AMP_MODELS.voice.settings });
  /**
   * S'entendre dans le casque pendant qu'on joue. Coupé par défaut : sans casque,
   * le micro capte les haut-parleurs et le son « crie » (larsen).
   */
  readonly monitoring = signal(false);
  /** Durée de la prise en cours, en secondes. */
  readonly elapsed = signal(0);
  /** URL locale de la dernière prise, pour l'écouter avant de l'envoyer. */
  readonly takeUrl = signal('');

  private graph?: AmpGraph;
  private recorder?: MediaRecorder;
  private chunks: Blob[] = [];
  private take?: Blob;
  private timer?: ReturnType<typeof setInterval>;
  private samples?: Float32Array<ArrayBuffer>;

  /** Demande l'accès au micro et construit l'ampli. */
  async enable(): Promise<void> {
    if (this.graph) return;
    this.state.set('asking');
    this.error.set('');
    try {
      // Voix : annulation d'écho gardée (pas de larsen). Guitare : traitements coupés.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(this.model()) });
      this.graph = this.build(stream);
      this.applySettings();
      this.state.set('ready');
    } catch (error) {
      console.error('[Recorder] Micro indisponible', error);
      this.state.set('error');
      this.error.set(
        (error as DOMException)?.name === 'NotAllowedError'
          ? 'Accès au micro refusé. Autorise-le dans les réglages du navigateur pour enregistrer.'
          : 'Aucun micro disponible. Branche ta guitare (carte son) ou un micro.',
      );
    }
  }

  setModel(model: AmpModel): void {
    const switchesKind = isGuitarModel(model) !== isGuitarModel(this.model());
    this.model.set(model);
    if (switchesKind && this.graph) {
      // Passage voix ↔ guitare : on change les traitements du micro sans le rouvrir.
      for (const track of this.graph.stream.getAudioTracks()) {
        track.applyConstraints(micConstraints(model)).catch((error) => console.warn('[Recorder] Réglages du micro refusés', error));
      }
    }
    this.settings.set({ ...AMP_MODELS[model].settings });
    this.applySettings();
  }

  setDrive(drive: number): void {
    this.settings.update((s) => ({ ...s, drive: Math.min(1, Math.max(0, drive)) }));
    this.applySettings();
  }

  setTone(tone: number): void {
    this.settings.update((s) => ({ ...s, tone: Math.min(1, Math.max(0, tone)) }));
    this.applySettings();
  }

  setMonitoring(on: boolean): void {
    this.monitoring.set(on);
    if (this.graph) this.graph.monitor.gain.value = on ? 1 : 0;
  }

  /** Niveau de la guitare après l'ampli (0 à 1), pour le vu-mètre d'entrée. */
  readInputLevel(): number {
    if (!this.graph) return 0;
    const samples = (this.samples ??= new Float32Array(this.graph.meter.fftSize));
    this.graph.meter.getFloatTimeDomainData(samples);
    return levelFromSamples(samples);
  }

  /**
   * Lance l'enregistrement et la musique en même temps, depuis le repère A
   * de la boucle s'il y en a une, sinon depuis le début.
   */
  start(): void {
    if (!this.graph || this.state() === 'recording') return;
    const type = pickRecordingType((t) => MediaRecorder.isTypeSupported(t));
    if (!type) {
      this.state.set('error');
      this.error.set("Ce navigateur ne sait pas enregistrer l'audio.");
      return;
    }
    this.discard();
    this.chunks = [];
    const recorder = new MediaRecorder(this.graph.mix.stream, { mimeType: type });
    recorder.ondataavailable = (event) => {
      if (event.data.size) this.chunks.push(event.data);
    };
    recorder.onstop = () => {
      this.take = new Blob(this.chunks, { type: baseType(type) });
      this.takeUrl.set(URL.createObjectURL(this.take));
      this.state.set('recorded');
    };
    this.recorder = recorder;

    this.engine.seek(this.engine.loop()?.start ?? 0);
    this.engine.play();
    recorder.start();
    this.elapsed.set(0);
    this.timer = setInterval(() => this.elapsed.update((s) => s + 1), 1000);
    this.state.set('recording');
  }

  /** Arrête l'enregistrement et la musique ; la prise arrive dans takeUrl. */
  stop(): void {
    if (this.state() !== 'recording') return;
    clearInterval(this.timer);
    this.engine.pause();
    this.recorder?.stop();
  }

  /** La prise sous forme de fichier, prête pour TrackService.upload(). */
  takeFile(): File | null {
    if (!this.take) return null;
    return new File([this.take], takeFileName(this.take.type), { type: this.take.type });
  }

  /** Jette la prise (recommencer). */
  discard(): void {
    const url = this.takeUrl();
    if (url) URL.revokeObjectURL(url);
    this.takeUrl.set('');
    this.take = undefined;
    if (this.state() === 'recorded') this.state.set('ready');
  }

  /** Coupe le micro et débranche l'ampli (lecteur fermé, page quittée). */
  disable(): void {
    if (this.state() === 'recording') this.stop();
    clearInterval(this.timer);
    this.discard();
    if (this.graph) {
      this.graph.stream.getTracks().forEach((track) => track.stop());
      this.graph.source.disconnect();
      this.graph.monitor.disconnect();
      this.engine.output().disconnect(this.graph.mix);
      this.graph = undefined;
    }
    this.state.set('idle');
  }

  private build(stream: MediaStream): AmpGraph {
    const context = this.engine.audioContext();
    void context.resume();
    const source = context.createMediaStreamSource(stream);
    const drive = context.createGain();
    const shaper = context.createWaveShaper();
    shaper.oversample = '4x'; // moins de « grésillement » numérique dans la saturation
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    const cabLow = context.createBiquadFilter();
    cabLow.type = 'highpass';
    cabLow.frequency.value = 90;
    const cabHigh = context.createBiquadFilter();
    cabHigh.type = 'lowpass';
    cabHigh.frequency.value = 5500;
    const level = context.createGain();
    const monitor = context.createGain();
    const meter = context.createAnalyser();
    meter.fftSize = 1024;
    const mix = context.createMediaStreamDestination();

    source.connect(drive).connect(shaper).connect(tone).connect(cabLow).connect(cabHigh).connect(level);
    level.connect(monitor).connect(context.destination);
    level.connect(meter);
    level.connect(mix);
    // La musique rejoint la guitare dans le mélange enregistré.
    this.engine.output().connect(mix);

    return { stream, source, drive, shaper, tone, cabLow, cabHigh, level, monitor, meter, mix };
  }

  private applySettings(): void {
    if (!this.graph) return;
    const { drive, tone } = this.settings();
    if (!isGuitarModel(this.model())) {
      // Voix : signal propre, on retire seulement le grondement sous 80 Hz.
      this.graph.drive.gain.value = 1;
      this.graph.shaper.curve = null;
      this.graph.tone.frequency.value = 18000;
      this.graph.cabLow.frequency.value = 80;
      this.graph.cabHigh.frequency.value = 18000;
      this.graph.level.gain.value = 1;
    } else {
      this.graph.drive.gain.value = 1 + drive * 30;
      this.graph.shaper.curve = distortionCurve(drive);
      this.graph.tone.frequency.value = toneFrequency(tone);
      this.graph.cabLow.frequency.value = 90;
      this.graph.cabHigh.frequency.value = 5500;
      this.graph.level.gain.value = makeupGain(drive);
    }
    this.graph.monitor.gain.value = this.monitoring() ? 1 : 0;
  }
}
