import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { AudioEngineService } from '../../shared/services/audio-engine.service';
import { MixSettings, StudioService } from '../../shared/services/studio.service';
import { TrackService } from '../../shared/services/track.service';
import { takeTitle } from '../../shared/utils/amp';
import { firstName } from '../../shared/utils/greeting';
import { downloadName, saveBlobUrl } from '../../shared/utils/download';
import { drawPoster, POSTER_HEIGHT, POSTER_WIDTH } from '../../shared/utils/poster';
import { RHYTHMS } from '../../shared/utils/rhythms';
import { barPercent, COUNT_IN, FX_PRESETS, FxPresetId, hasFx, matchPreset, NO_PERCS, Selection, selectionFromDrag, VoiceFx } from '../../shared/utils/studio-mix';
import { formatTime } from '../audio-player/format-time';
import { CoverComponent } from '../cover/cover';
import { KhatamComponent } from '../khatam/khatam';

/**
 * Studio > Record > session (rendu, « comme FL Studio en petit ») :
 * 1. l'instru choisie est chargée ;  2. ● : décompte, l'instru démarre et
 * seule la voix est enregistrée ;  3. la prise apparaît sous l'instru, on
 * peut sélectionner un passage et lui mettre des effets (ou à toute la voix),
 * régler les volumes, le panoramique et le calage ;  4. on écoute le mix,
 * puis on l'enregistre dans Mes prises ou on le télécharge.
 *
 */
@Component({
  imports: [RouterLink, CoverComponent, KhatamComponent],
  templateUrl: './studio-session.html',
  styleUrl: './studio-session.css',
})
export class StudioSessionComponent implements OnInit, OnDestroy {
  readonly studio = inject(StudioService);
  private readonly engine = inject(AudioEngineService);
  private readonly tracks = inject(TrackService);
  private readonly auth = inject(AuthService);

  private readonly route = inject(ActivatedRoute).snapshot;
  /** Lus dans l'URL : /studio/record/:id?title=…&bpm=… */
  readonly id = signal(this.route.paramMap.get('id') ?? '');
  readonly title = signal(this.route.queryParamMap.get('title') || 'Instru');
  readonly tempo = signal(parseBpm(this.route.queryParamMap.get('bpm')));

  readonly instruVolume = signal(0.8);
  readonly voiceVolume = signal(1);
  readonly voicePan = signal(0);
  readonly offsetMs = signal(0);
  readonly fx = signal<VoiceFx>({ ...FX_PRESETS.sec.fx });
  readonly scope = signal<'all' | 'selection'>('all');
  readonly selection = signal<Selection | null>(null);
  /** Piste percus : un rythme de la Table (null = aucune), son volume et son calage en ms. */
  readonly percRhythm = signal<string | null>(NO_PERCS.rhythm);
  readonly percVolume = signal(NO_PERCS.volume);
  readonly percOffsetMs = signal(0);
  readonly rhythms = RHYTHMS.map((r) => ({ id: r.id, label: r.label }));
  readonly percLabel = computed(() => RHYTHMS.find((r) => r.id === this.percRhythm())?.label ?? '');
  /** Grille de la piste percus : un trait par temps, un plus marqué par mesure. */
  readonly bar = computed(() => barPercent(this.tempo(), this.studio.instruDuration()));
  /** Le calage des percus décale aussi la grille dessinée (en % de la timeline). */
  readonly percShift = computed(() => {
    const tempo = this.tempo();
    return tempo ? (this.percOffsetMs() / 1000) * (tempo / 240) * this.bar() : 0;
  });
  /** Mot affiché pendant le décompte (Doum, Tek, Tek, Yallah). */
  readonly countWord = computed(() => COUNT_IN[4 - this.studio.countdown()]?.word ?? '');

  readonly presets = (Object.keys(FX_PRESETS) as FxPresetId[]).map((id) => ({ id, label: FX_PRESETS[id].label }));
  readonly preset = computed(() => matchPreset(this.fx()));
  readonly hasFx = computed(() => hasFx(this.fx()));
  readonly saving = signal(false);
  readonly progress = signal(0);
  readonly message = signal('');
  readonly saveError = signal('');

  readonly settings = computed<MixSettings>(() => ({
    instruVolume: this.instruVolume(),
    voiceVolume: this.voiceVolume(),
    voicePan: this.voicePan(),
    offset: this.offsetMs() / 1000,
    fx: this.fx(),
    scope: this.selection() ? this.scope() : 'all',
    selection: this.selection(),
    bpm: this.tempo(),
    percs: { rhythm: this.percRhythm(), volume: this.percVolume(), offset: this.percOffsetMs() / 1000 },
  }));

  /** Positions en % de la timeline (qui représente toute l'instru). */
  readonly duration = computed(() => this.studio.instruDuration() || 1);
  readonly playhead = computed(() => (100 * this.studio.position()) / this.duration());
  readonly voiceBox = computed(() => ({
    left: (100 * Math.max(0, this.offsetMs() / 1000)) / this.duration(),
    width: (100 * this.studio.voiceDuration()) / this.duration(),
  }));
  readonly selectionBox = computed(() => {
    const s = this.selection();
    return s ? { left: (100 * s.start) / this.duration(), width: (100 * (s.end - s.start)) / this.duration() } : null;
  });
  readonly recording = computed(() => this.studio.state() === 'recording' || this.studio.state() === 'countdown');

  readonly formatTime = formatTime;
  private drag?: { x0: number; width: number; left: number };

  ngOnInit(): void {
    // Le lecteur du bas se tait : on n'entend que la session.
    if (this.engine.playing()) this.engine.pause();
    void this.studio.load(this.id());
  }

  ngOnDestroy(): void {
    this.studio.close();
  }

  async toggleRecord(): Promise<void> {
    if (this.recording()) {
      this.studio.stopRecording();
      return;
    }
    this.message.set('');
    this.selection.set(null);
    await this.studio.record(this.settings());
    // La prise est calée automatiquement (retard du micro et des haut-parleurs).
    this.offsetMs.set(Math.round(this.studio.measuredOffset() * 1000));
  }

  togglePlay(): void {
    if (this.studio.playing()) this.studio.pause();
    else void this.studio.play(this.settings());
  }

  /** Un réglage a changé : si ça joue, on relance au même endroit pour l'entendre tout de suite. */
  apply(): void {
    if (this.studio.playing() && this.studio.state() === 'ready') void this.studio.play(this.settings());
  }

  usePreset(id: FxPresetId): void {
    this.fx.set({ ...FX_PRESETS[id].fx });
    this.apply();
  }

  setFx<K extends keyof VoiceFx>(key: K, value: VoiceFx[K]): void {
    this.fx.update((fx) => ({ ...fx, [key]: value }));
  }

  /** Choisit le rythme de la piste percus (null = les couper). */
  usePercs(id: string | null): void {
    this.percRhythm.set(id);
    this.apply();
  }

  setScope(scope: 'all' | 'selection'): void {
    this.scope.set(scope);
    this.apply();
  }

  clearSelection(): void {
    this.selection.set(null);
    this.scope.set('all');
    this.apply();
  }

  /** Clic sur la timeline : se déplacer. */
  seekAt(event: MouseEvent, element: HTMLElement): void {
    const rect = element.getBoundingClientRect();
    this.studio.seek(((event.clientX - rect.left) / rect.width) * this.duration(), this.settings());
  }

  /** Glisser sur la piste voix : sélectionner un passage (un simple clic = se déplacer). */
  dragStart(event: PointerEvent, element: HTMLElement): void {
    if (!this.studio.voiceWave().length || this.recording()) return;
    const rect = element.getBoundingClientRect();
    this.drag = { x0: event.clientX - rect.left, width: rect.width, left: rect.left };
    element.setPointerCapture?.(event.pointerId);
  }

  dragMove(event: PointerEvent): void {
    if (!this.drag) return;
    const s = selectionFromDrag(this.drag.x0, event.clientX - this.drag.left, this.drag.width, this.duration());
    if (s) this.selection.set(s);
  }

  dragEnd(event: PointerEvent): void {
    if (!this.drag) return;
    const { x0, width, left } = this.drag;
    this.drag = undefined;
    const s = selectionFromDrag(x0, event.clientX - left, width, this.duration());
    if (s) {
      this.selection.set(s);
      this.scope.set('selection');
      this.apply();
    } else {
      this.studio.seek((x0 / width) * this.duration(), this.settings());
    }
  }

  /** Calcule le mix et l'envoie dans Mes prises, lié à l'instru (basedOn). */
  async save(): Promise<void> {
    if (this.saving() || !this.studio.hasVoice) return;
    this.saving.set(true);
    this.saveError.set('');
    this.message.set('');
    this.progress.set(0);
    try {
      const blob = await this.studio.render(this.settings());
      const file = new File([blob], 'prise.wav', { type: 'audio/wav' });
      this.tracks.upload(file, takeTitle(this.title()), this.id()).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.progress.set(Math.round((100 * event.loaded) / event.total));
          } else if (event.type === HttpEventType.Response && event.body) {
            this.saving.set(false);
            this.message.set(`Mabrouk ! « ${event.body.title} » est dans ta Bibliothèque, onglet Mes prises (privée, tu peux la partager à ta halqa).`);
          }
        },
        error: (error: HttpErrorResponse) => {
          console.error('[Studio] Envoi du mix impossible', error);
          this.saving.set(false);
          this.saveError.set(error.error?.message ?? "L'envoi a échoué, réessaie.");
        },
      });
    } catch (error) {
      console.error('[Studio] Mix impossible', error);
      this.saving.set(false);
      this.saveError.set('Le mix n’a pas pu être calculé.');
    }
  }

  /** Télécharge le mix en WAV, sans l'envoyer. */
  async download(): Promise<void> {
    if (this.saving() || !this.studio.hasVoice) return;
    this.saving.set(true);
    try {
      const blob = await this.studio.render(this.settings());
      const url = URL.createObjectURL(blob);
      saveBlobUrl(url, downloadName(takeTitle(this.title()), 'audio/wav'));
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      console.error('[Studio] Mix impossible', error);
      this.saveError.set('Le mix n’a pas pu être calculé.');
    } finally {
      this.saving.set(false);
    }
  }

  /** L'affiche de la prise (PNG) : pochette en zellige, titre, onde de la voix, réglages. */
  async poster(): Promise<void> {
    if (!this.studio.hasVoice) return;
    const canvas = document.createElement('canvas');
    canvas.width = POSTER_WIDTH;
    canvas.height = POSTER_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    await document.fonts?.ready; // la police de l'appli, sinon le texte part en police par défaut
    const preset = this.preset();
    drawPoster(ctx, {
      title: this.title(),
      artist: firstName(this.auth.currentUser()?.name),
      wave: this.studio.voiceWave(),
      details: [
        this.tempo() ? `${this.tempo()} BPM` : '',
        this.percLabel() ? `Percus ${this.percLabel()}` : '',
        preset && preset !== 'sec' ? FX_PRESETS[preset].label : this.hasFx() ? 'Effets perso' : '',
      ],
      date: new Date(),
    });
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      saveBlobUrl(url, downloadName('Affiche ' + this.title(), 'image/png'));
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, 'image/png');
  }

  num(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  percent(value: number): string {
    return Math.round(value * 100) + ' %';
  }

  panLabel(value: number): string {
    if (Math.abs(value) < 0.05) return 'Centre';
    return (value < 0 ? 'G ' : 'D ') + Math.round(Math.abs(value) * 100);
  }
}

/** « 96 » → 96 ; vide, nul ou invalide → null (tempo inconnu). */
export function parseBpm(value: string | null): number | null {
  const n = Number(value);
  return value && Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}
