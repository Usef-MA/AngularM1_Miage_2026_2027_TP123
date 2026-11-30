import { RouterLink } from '@angular/router';
import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { detectPitch, GUITAR_STRINGS, inTune, nearestString, Note, noteFromFrequency } from '../../shared/utils/pitch';
import { clampBpm, MAX_BPM, MIN_BPM, scheduleBeats, tapTempo } from '../../shared/utils/metronome';

/** Toutes les 25 ms, le métronome programme les clics des 100 prochaines ms. */
const SCHEDULER_MS = 25;
/** Lissage de l'aiguille de l'accordeur (0 = figée, 1 = brute). */
const NEEDLE_SMOOTHING = 0.25;

/**
 * Mission 10 (bonus) — page « Outils » : accordeur au micro et métronome.
 * Les deux utilisent l'AudioContext du moteur audio de l'application.
 */
@Component({
  imports: [DecimalPipe, RouterLink],
  templateUrl: './tools-page.html',
  styleUrl: './tools-page.css',
})
export class ToolsPageComponent implements OnDestroy {
  private readonly engine = inject(AudioEngineService);

  // ---------------- Accordeur
  readonly strings = GUITAR_STRINGS;
  readonly tunerOn = signal(false);
  readonly tunerError = signal('');
  readonly note = signal<Note | null>(null);
  readonly frequency = signal(0);
  readonly cents = signal(0);
  readonly closest = computed(() => (this.frequency() ? nearestString(this.frequency()) : null));
  readonly tuned = computed(() => this.note() !== null && inTune(this.cents()));
  /** Angle de l'aiguille : ±50 centièmes → ±45°. */
  readonly needle = computed(() => Math.max(-45, Math.min(45, this.cents() * 0.9)));

  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private analyser?: AnalyserNode;
  private samples?: Float32Array<ArrayBuffer>;
  private frame = 0;

  // ---------------- Métronome
  readonly minBpm = MIN_BPM;
  readonly maxBpm = MAX_BPM;
  readonly bpm = signal(90);
  readonly beatsPerBar = signal(4);
  readonly signatures = [2, 3, 4, 6];
  readonly running = signal(false);
  /** Temps en cours dans la mesure (-1 = arrêté), pour les points lumineux. */
  readonly currentBeat = signal(-1);
  readonly beats = computed(() => Array.from({ length: this.beatsPerBar() }, (_, i) => i));

  private timer?: ReturnType<typeof setInterval>;
  private next = 0;
  private index = 0;
  private taps: number[] = [];
  private visuals: ReturnType<typeof setTimeout>[] = [];

  async startTuner(): Promise<void> {
    if (this.tunerOn()) return;
    this.tunerError.set('');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const context = this.engine.audioContext();
      void context.resume();
      this.source = context.createMediaStreamSource(this.stream);
      this.analyser = context.createAnalyser();
      this.analyser.fftSize = 4096; // ≈ 85 ms à 48 kHz : assez pour le Mi grave (82 Hz)
      this.source.connect(this.analyser);
      this.tunerOn.set(true);
      const tick = () => {
        this.listen();
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    } catch (error) {
      console.error('[Tools] Micro indisponible pour l’accordeur', error);
      this.tunerError.set(
        (error as DOMException)?.name === 'NotAllowedError'
          ? 'Accès au micro refusé. Autorise-le pour accorder ta guitare.'
          : 'Aucun micro disponible.',
      );
    }
  }

  /** Une mesure : lit le micro, trouve la note, lisse l'aiguille. */
  listen(): void {
    if (!this.analyser) return;
    const samples = (this.samples ??= new Float32Array(this.analyser.fftSize));
    this.analyser.getFloatTimeDomainData(samples);
    const frequency = detectPitch(samples, this.engine.audioContext().sampleRate);
    if (frequency === null) return; // silence : on garde la dernière note affichée
    const note = noteFromFrequency(frequency);
    // On lisse seulement si c'est la même note qu'avant ; une nouvelle note place l'aiguille directement.
    const previous = this.note();
    const same = previous?.name === note.name && previous.octave === note.octave;
    this.cents.update((c) => (same ? c + (note.cents - c) * NEEDLE_SMOOTHING : note.cents));
    this.frequency.set(frequency);
    this.note.set(note);
  }

  stopTuner(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.source?.disconnect();
    this.stream = undefined;
    this.source = undefined;
    this.analyser = undefined;
    this.tunerOn.set(false);
    this.note.set(null);
    this.frequency.set(0);
    this.cents.set(0);
  }

  setBpm(bpm: number): void {
    this.bpm.set(clampBpm(bpm));
  }

  setSignature(beats: number): void {
    this.beatsPerBar.set(beats);
    this.index = 0;
  }

  toggleMetronome(): void {
    if (this.running()) this.stopMetronome();
    else this.startMetronome();
  }

  startMetronome(): void {
    const context = this.engine.audioContext();
    void context.resume();
    this.next = context.currentTime + 0.05;
    this.index = 0;
    this.running.set(true);
    this.schedule();
    this.timer = setInterval(() => this.schedule(), SCHEDULER_MS);
  }

  stopMetronome(): void {
    clearInterval(this.timer);
    this.visuals.forEach(clearTimeout);
    this.visuals = [];
    this.running.set(false);
    this.currentBeat.set(-1);
  }

  /** Tap tempo : tape au rythme de la musique. */
  tap(now = performance.now()): void {
    this.taps = [...this.taps.filter((t) => now - t < 4000), now];
    const bpm = tapTempo(this.taps);
    if (bpm !== null) this.bpm.set(bpm);
  }

  /** Programme les clics des 100 prochaines ms sur l'horloge WebAudio. */
  schedule(): void {
    const context = this.engine.audioContext();
    const plan = scheduleBeats(context.currentTime, this.next, this.index, this.bpm(), this.beatsPerBar());
    this.next = plan.next;
    this.index = plan.index;
    for (const beat of plan.beats) {
      this.click(context, beat.time, beat.index === 0);
      // L'affichage suit le son : le point s'allume au moment du clic.
      const delay = Math.max(0, (beat.time - context.currentTime) * 1000);
      this.visuals.push(setTimeout(() => this.currentBeat.set(beat.index), delay));
    }
    if (this.visuals.length > 32) this.visuals = this.visuals.slice(-16);
  }

  ngOnDestroy(): void {
    this.stopTuner();
    this.stopMetronome();
  }

  /** Un « tic » : un bip très court, plus aigu sur le premier temps. */
  private click(context: AudioContext, time: number, accent: boolean): void {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = accent ? 1600 : 1000;
    gain.gain.setValueAtTime(accent ? 0.9 : 0.55, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(time);
    oscillator.stop(time + 0.06);
  }
}
