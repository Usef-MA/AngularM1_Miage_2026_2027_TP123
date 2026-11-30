import { TestBed } from '@angular/core/testing';
import { AudioEngineService } from './audio-engine.service';
import { RecorderService } from './recorder.service';
import { AMP_MODELS, distortionCurve } from '../utils/amp';

/** Faux nœud WebAudio : note ses branchements. */
class FakeNode {
  readonly gain = { value: 1 };
  readonly frequency = { value: 0 };
  type = '';
  curve: Float32Array | null = null;
  oversample = 'none';
  fftSize = 1024;
  readonly stream = { id: 'mix' };
  readonly outputs: FakeNode[] = [];
  constructor(readonly kind: string) {}
  connect(node: FakeNode) {
    this.outputs.push(node);
    return node;
  }
  disconnect = vi.fn();
  getFloatTimeDomainData(data: Float32Array) {
    data.fill(0.5);
  }
}

class FakeContext {
  readonly destination = new FakeNode('destination');
  readonly nodes: FakeNode[] = [];
  resume = () => Promise.resolve();
  private make(kind: string) {
    const node = new FakeNode(kind);
    this.nodes.push(node);
    return node;
  }
  createMediaStreamSource = () => this.make('source');
  createGain = () => this.make('gain');
  createWaveShaper = () => this.make('shaper');
  createBiquadFilter = () => this.make('filter');
  createAnalyser = () => this.make('analyser');
  createMediaStreamDestination = () => this.make('mix');
}

class FakeRecorder {
  static instances: FakeRecorder[] = [];
  static isTypeSupported = (type: string) => type.startsWith('audio/webm');
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;
  constructor(readonly stream: unknown, readonly options: { mimeType: string }) {
    FakeRecorder.instances.push(this);
  }
  start = vi.fn();
  stop = vi.fn(() => {
    this.ondataavailable?.({ data: new Blob(['son'], { type: this.options.mimeType }) });
    this.onstop?.();
  });
}

describe('RecorderService (jouer par-dessus)', () => {
  let recorder: RecorderService;
  let engine: AudioEngineService;
  let context: FakeContext;
  let musicOut: FakeNode;
  const micTrack = { stop: vi.fn(), applyConstraints: vi.fn().mockResolvedValue(undefined) };

  beforeEach(() => {
    context = new FakeContext();
    musicOut = new FakeNode('music');
    FakeRecorder.instances = [];
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [micTrack], getAudioTracks: () => [micTrack] }) },
    });
    URL.createObjectURL = vi.fn(() => 'blob:prise');
    URL.revokeObjectURL = vi.fn();
    engine = TestBed.inject(AudioEngineService);
    vi.spyOn(engine, 'audioContext').mockReturnValue(context as unknown as AudioContext);
    vi.spyOn(engine, 'output').mockReturnValue(musicOut as unknown as AudioNode);
    vi.spyOn(engine, 'play').mockImplementation(() => undefined);
    vi.spyOn(engine, 'pause').mockImplementation(() => undefined);
    vi.spyOn(engine, 'seek').mockImplementation(() => undefined);
    recorder = TestBed.inject(RecorderService);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('par défaut : mode Voix, micro avec annulation d\'écho, sans retour dans les haut-parleurs (pas de larsen)', async () => {
    await recorder.enable();
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    expect(recorder.state()).toBe('ready');
    expect(recorder.model()).toBe('voice');
    expect(recorder.monitoring()).toBe(false);
    const shaper = context.nodes.find((n) => n.kind === 'shaper')!;
    expect(shaper.curve).toBeNull();
    expect(context.nodes.filter((n) => n.kind === 'gain').at(-1)!.gain.value).toBe(0);
  });

  it('passer à un son de guitare coupe les traitements « téléphone » du micro', async () => {
    await recorder.enable();
    recorder.setModel('crunch');
    expect(micTrack.applyConstraints).toHaveBeenCalledWith({ echoCancellation: false, noiseSuppression: false, autoGainControl: false });
    micTrack.applyConstraints.mockClear();
    recorder.setModel('disto');
    expect(micTrack.applyConstraints).not.toHaveBeenCalled();
  });

  it('branche micro → drive → saturation → tonalité → baffle → volume, et la musique dans le mélange', async () => {
    await recorder.enable();
    const [source, drive, shaper, tone, cabLow, cabHigh, level] = context.nodes;
    expect(source.outputs).toEqual([drive]);
    expect(drive.outputs).toEqual([shaper]);
    expect(shaper.outputs).toEqual([tone]);
    expect(tone.outputs).toEqual([cabLow]);
    expect(cabLow.outputs).toEqual([cabHigh]);
    expect(cabHigh.outputs).toEqual([level]);
    const mix = context.nodes.find((n) => n.kind === 'mix')!;
    expect(level.outputs).toContain(mix);
    expect(musicOut.outputs).toContain(mix);
  });

  it('micro refusé : état « error » et message clair', async () => {
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValue(
      Object.assign(new Error('refus'), { name: 'NotAllowedError' }),
    );
    await recorder.enable();
    expect(recorder.state()).toBe('error');
    expect(recorder.error()).toContain('refusé');
  });

  it('changer de son applique la courbe de saturation et la tonalité', async () => {
    await recorder.enable();
    recorder.setModel('disto');
    const shaper = context.nodes.find((n) => n.kind === 'shaper')!;
    expect(Array.from(shaper.curve!)).toEqual(Array.from(distortionCurve(AMP_MODELS.disto.settings.drive)));
    recorder.setMonitoring(true);
    expect(context.nodes.filter((n) => n.kind === 'gain').at(-1)!.gain.value).toBe(1);
    recorder.setMonitoring(false);
    expect(context.nodes.filter((n) => n.kind === 'gain').at(-1)!.gain.value).toBe(0);
  });

  it('enregistre depuis A (ou le début), puis donne une prise prête à envoyer', async () => {
    await recorder.enable();
    engine.loop.set({ start: 42, end: 70 });
    recorder.start();
    expect(engine.seek).toHaveBeenCalledWith(42);
    expect(engine.play).toHaveBeenCalled();
    expect(recorder.state()).toBe('recording');
    expect(FakeRecorder.instances[0].options.mimeType).toBe('audio/webm;codecs=opus');

    recorder.stop();
    expect(engine.pause).toHaveBeenCalled();
    expect(recorder.state()).toBe('recorded');
    expect(recorder.takeUrl()).toBe('blob:prise');
    const file = recorder.takeFile()!;
    expect(file.name).toBe('prise.webm');
    expect(file.type).toBe('audio/webm');
  });

  it('disable() coupe le micro, débranche tout et revient à « idle »', async () => {
    await recorder.enable();
    recorder.disable();
    expect(micTrack.stop).toHaveBeenCalled();
    expect(recorder.state()).toBe('idle');
    expect(recorder.takeFile()).toBeNull();
  });
});
