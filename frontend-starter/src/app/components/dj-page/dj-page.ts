import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { PlaybackService } from '../../shared/services/playback.service';
import { crossfade, djFilter, INSTRUMENTS, Instrument, InstrumentId, playInstrument, riadImpulse } from '../../shared/utils/moroccan-synth';
import { emptyGrid, gridFromRhythm, LANES, PAD_KEYS, Rhythm, RHYTHMS, scheduleSteps } from '../../shared/utils/rhythms';

/** Toutes les 25 ms, on programme les pas des 100 prochaines ms. */
const SCHEDULER_MS = 25;

/** Les nœuds WebAudio de la table : entrée → filtre DJ → (sec + écho + réverbe) → volume → sortie. */
interface DeckGraph {
  input: GainNode;
  filter: BiquadFilterNode;
  echoSend: GainNode;
  echo: DelayNode;
  reverbSend: GainNode;
  master: GainNode;
}

/**
 * « Table » : une table de DJ marocaine.
 * - 16 pads d'instruments marocains synthétisés (souris, tactile ou clavier) ;
 * - un séquenceur avec des rythmes traditionnels (Gnaoua, Chaâbi, Maqsum, Malfuf) ;
 * - des effets (filtre DJ, écho, réverbe « Riad ») ;
 * - un crossfader entre le morceau en cours (lecteur) et la table.
 */
@Component({
  imports: [DecimalPipe],
  templateUrl: './dj-page.html',
  styleUrl: './dj-page.css',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class DjPageComponent implements OnDestroy {
  private readonly engine = inject(AudioEngineService);
  readonly playback = inject(PlaybackService);

  readonly pads = INSTRUMENTS.map((instrument, i) => ({ ...instrument, key: PAD_KEYS[i] }));
  readonly lanes = LANES.map((id) => INSTRUMENTS.find((i) => i.id === id)!);
  readonly rhythms = RHYTHMS;

  /** Pads allumés en ce moment (pour l'éclair visuel). */
  readonly lit = signal<Set<InstrumentId>>(new Set());

  // ---- Séquenceur
  readonly rhythm = signal<Rhythm>(RHYTHMS[0]);
  readonly steps = computed(() => this.rhythm().steps);
  readonly grid = signal<Record<string, boolean[]>>(gridFromRhythm(RHYTHMS[0]));
  readonly bpm = signal(RHYTHMS[0].bpm);
  readonly running = signal(false);
  readonly currentStep = signal(-1);
  /** Un groupe de cases par temps (4 temps par mesure). */
  readonly beatSize = computed(() => this.steps() / 4);
  readonly stepIndexes = computed(() => Array.from({ length: this.steps() }, (_, i) => i));

  // ---- Effets et mixage
  readonly filterX = signal(0);
  readonly echo = signal(0);
  readonly reverb = signal(0.25);
  readonly volume = signal(0.85);
  readonly fader = signal(0.5);

  private graph?: DeckGraph;
  private timer?: ReturnType<typeof setInterval>;
  private next = 0;
  private step = 0;
  private timeouts: ReturnType<typeof setTimeout>[] = [];
  private readonly trackVolume = this.engine.volume();

  /** Frappe un pad tout de suite. */
  hit(id: InstrumentId): void {
    const graph = this.ensureGraph();
    const context = this.engine.audioContext();
    void context.resume();
    playInstrument(context, graph.input, id, context.currentTime);
    this.flash(id, 0);
  }

  onKey(event: KeyboardEvent): void {
    // On ne capture pas les touches quand on écrit dans un champ, ni la répétition automatique.
    const target = event.target;
    const typing = target instanceof Element && !!target.closest('input:not([type="range"]), textarea, select');
    if (event.repeat || event.metaKey || event.ctrlKey || typing) return;
    if (event.code === 'Space') {
      event.preventDefault();
      this.toggle();
      return;
    }
    const index = PAD_KEYS.findIndex((k) => k.code === event.code);
    if (index >= 0) {
      event.preventDefault();
      this.hit(this.pads[index].id);
    }
  }

  // ---------------------------------------------------------------- Séquenceur

  loadRhythm(rhythm: Rhythm): void {
    this.rhythm.set(rhythm);
    this.grid.set(gridFromRhythm(rhythm));
    this.bpm.set(rhythm.bpm);
    this.step = 0;
  }

  clear(): void {
    this.grid.set(emptyGrid(this.steps()));
  }

  toggleStep(lane: InstrumentId, step: number): void {
    this.grid.update((grid) => ({ ...grid, [lane]: grid[lane].map((on, i) => (i === step ? !on : on)) }));
  }

  setBpm(bpm: number): void {
    this.bpm.set(Math.min(180, Math.max(60, Math.round(bpm) || 100)));
  }

  toggle(): void {
    if (this.running()) this.stop();
    else this.start();
  }

  start(): void {
    this.ensureGraph();
    const context = this.engine.audioContext();
    void context.resume();
    this.next = context.currentTime + 0.05;
    this.step = 0;
    this.running.set(true);
    this.schedule();
    this.timer = setInterval(() => this.schedule(), SCHEDULER_MS);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timeouts.forEach(clearTimeout);
    this.timeouts = [];
    this.running.set(false);
    this.currentStep.set(-1);
  }

  /** Programme les pas à venir et les sons cochés à chaque pas. */
  schedule(): void {
    const graph = this.ensureGraph();
    const context = this.engine.audioContext();
    const plan = scheduleSteps(context.currentTime, this.next, this.step, this.bpm(), this.steps());
    this.next = plan.next;
    this.step = plan.step;
    const grid = this.grid();
    for (const { time, step } of plan.due) {
      const delay = Math.max(0, (time - context.currentTime) * 1000);
      for (const lane of LANES) {
        if (grid[lane]?.[step]) {
          playInstrument(context, graph.input, lane, time);
          this.flash(lane, delay);
        }
      }
      this.timeouts.push(setTimeout(() => this.currentStep.set(step), delay));
    }
    if (this.timeouts.length > 64) this.timeouts = this.timeouts.slice(-32);
  }

  // ---------------------------------------------------------------- Effets

  setFilter(x: number): void {
    this.filterX.set(x);
    if (!this.graph) return;
    const { type, frequency } = djFilter(x);
    this.graph.filter.type = type;
    this.graph.filter.frequency.value = frequency;
  }

  setEcho(x: number): void {
    this.echo.set(x);
    if (this.graph) this.graph.echoSend.gain.value = x * 0.7;
  }

  setReverb(x: number): void {
    this.reverb.set(x);
    if (this.graph) this.graph.reverbSend.gain.value = x;
  }

  setVolume(x: number): void {
    this.volume.set(x);
    this.applyFader();
  }

  /** Crossfader : -1 = seulement le morceau, +1 = seulement la table. */
  setFader(x: number): void {
    this.fader.set(x);
    this.applyFader();
  }

  value(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  family(instrument: Instrument): string {
    return instrument.family;
  }

  ngOnDestroy(): void {
    this.stop();
    // On rend au lecteur le volume qu'il avait avant d'ouvrir la table.
    this.engine.setVolume(this.trackVolume);
    this.graph?.master.disconnect();
  }

  private applyFader(): void {
    const { track, table } = crossfade(this.fader() * 2 - 1);
    this.engine.setVolume(this.trackVolume * track);
    if (this.graph) this.graph.master.gain.value = this.volume() * table;
  }

  private flash(id: InstrumentId, delay: number): void {
    const on = () => {
      this.lit.update((set) => new Set(set).add(id));
      this.timeouts.push(
        setTimeout(() => {
          this.lit.update((set) => {
            const next = new Set(set);
            next.delete(id);
            return next;
          });
        }, 120),
      );
    };
    if (delay) this.timeouts.push(setTimeout(on, delay));
    else on();
  }

  /** Construit la chaîne d'effets au premier son (le navigateur exige un geste de l'utilisateur). */
  private ensureGraph(): DeckGraph {
    if (this.graph) return this.graph;
    const context = this.engine.audioContext();
    const input = context.createGain();
    const filter = context.createBiquadFilter();
    const master = context.createGain();

    // Écho calé sur le tempo (une croche pointée), qui se répète en s'atténuant.
    const echoSend = context.createGain();
    const echo = context.createDelay(2);
    echo.delayTime.value = (60 / this.bpm()) * 0.75;
    const feedback = context.createGain();
    feedback.gain.value = 0.4;

    // Réverbe « Riad » : l'écho d'une cour intérieure carrelée.
    const reverbSend = context.createGain();
    const convolver = context.createConvolver();
    const [left, right] = riadImpulse(context.sampleRate);
    const impulse = context.createBuffer(2, left.length, context.sampleRate);
    impulse.copyToChannel(left, 0);
    impulse.copyToChannel(right, 1);
    convolver.buffer = impulse;

    input.connect(filter);
    filter.connect(master);
    filter.connect(echoSend).connect(echo).connect(master);
    echo.connect(feedback).connect(echo);
    filter.connect(reverbSend).connect(convolver).connect(master);
    master.connect(context.destination);

    this.graph = { input, filter, echoSend, echo, reverbSend, master };
    this.setFilter(this.filterX());
    this.setEcho(this.echo());
    this.setReverb(this.reverb());
    this.applyFader();
    return this.graph;
  }
}
