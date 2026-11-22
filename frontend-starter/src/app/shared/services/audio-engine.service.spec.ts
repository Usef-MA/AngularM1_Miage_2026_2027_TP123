import { TestBed } from '@angular/core/testing';
import { AudioEngineService } from './audio-engine.service';

/**
 * jsdom (le faux navigateur des tests) ne connaît pas la WebAudio API :
 * on la remplace par un faux AudioContext qui crée des nœuds factices
 * et note dans quel ordre ils sont branchés.
 */
class FakeNode {
  readonly gain = { value: 0 };
  readonly pan = { value: 0 };
  readonly frequency = { value: 0 };
  type = '';
  fftSize = 2048;
  /** Nœuds branchés à la sortie de celui-ci, dans l'ordre. */
  readonly outputs: FakeNode[] = [];
  /** Valeur renvoyée par l'analyseur (vu-mètre) dans les tests. */
  level = 0;
  constructor(readonly kind: string) {}
  connect(node: FakeNode): FakeNode {
    this.outputs.push(node);
    return node;
  }
  getFloatTimeDomainData(data: Float32Array) {
    data.fill(this.level);
  }
  getByteFrequencyData(data: Uint8Array) {
    data.fill(Math.round(this.level * 255));
  }
  getByteTimeDomainData(data: Uint8Array) {
    data.fill(128);
  }
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  readonly destination = new FakeNode('destination');
  source?: FakeNode;
  readonly filters: FakeNode[] = [];
  readonly analysers: FakeNode[] = [];
  readonly sampleRate = 48000;
  panner?: FakeNode;
  gain?: FakeNode;
  splitter?: FakeNode;
  constructor() {
    FakeAudioContext.instances.push(this);
  }
  resume() {
    return Promise.resolve();
  }
  createMediaElementSource() {
    return (this.source = new FakeNode('source'));
  }
  createBiquadFilter() {
    const filter = new FakeNode('filter');
    this.filters.push(filter);
    return filter;
  }
  createStereoPanner() {
    return (this.panner = new FakeNode('panner'));
  }
  createGain() {
    return (this.gain = new FakeNode('gain'));
  }
  createChannelSplitter() {
    return (this.splitter = new FakeNode('splitter'));
  }
  createAnalyser() {
    const analyser = new FakeNode('analyser');
    this.analysers.push(analyser);
    return analyser;
  }
}

describe('AudioEngineService', () => {
  let engine: AudioEngineService;

  beforeEach(() => {
    FakeAudioContext.instances = [];
    vi.stubGlobal('AudioContext', FakeAudioContext);
    // jsdom ne sait pas lire de son : play() et load() ne font rien.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    TestBed.configureTestingModule({});
    engine = TestBed.inject(AudioEngineService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('branche la chaîne source → graves → médiums → aigus → balance → volume → sortie', () => {
    engine.load('blob:piste-1');

    const context = FakeAudioContext.instances[0];
    const chain: string[] = [];
    // On suit la première sortie de chaque nœud : c'est le chemin vers les haut-parleurs.
    for (let node: FakeNode | undefined = context.source; node; node = node.outputs[0]) {
      chain.push(node.kind === 'filter' ? node.type : node.kind);
    }
    expect(chain).toEqual(['source', 'lowshelf', 'peaking', 'highshelf', 'panner', 'gain', 'destination']);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it('branche les analyseurs sur le son final (après volume)', () => {
    engine.load('blob:piste-1');

    const context = FakeAudioContext.instances[0];
    const [left, right, spectrum, backdrop] = context.analysers;
    // Le volume part vers les haut-parleurs, le séparateur G/D, le spectre et le fond En lecture.
    expect(context.gain?.outputs.map((node) => node.kind)).toEqual(['destination', 'splitter', 'analyser', 'analyser']);
    expect(context.gain?.outputs[2]).toBe(spectrum);
    expect(context.gain?.outputs[3]).toBe(backdrop);
    expect(context.splitter?.outputs).toEqual([left, right]);
  });

  it('readBackdrop() remplit les tampons du fond En lecture (faux avant la première piste)', () => {
    const freq = new Uint8Array(256);
    const wave = new Uint8Array(512);
    expect(engine.readBackdrop(freq, wave)).toBe(false);
    engine.load('blob:piste-1');
    FakeAudioContext.instances[0].analysers[3].level = 1;
    expect(engine.readBackdrop(freq, wave)).toBe(true);
    expect(freq[3]).toBe(255);
    expect(wave[10]).toBe(128);
  });

  it('readLevels() renvoie le niveau de chaque canal (0 avant la première piste)', () => {
    expect(engine.readLevels()).toEqual([0, 0]);

    engine.load('blob:piste-1');
    const [left, right] = FakeAudioContext.instances[0].analysers;
    left.level = 1; // 0 dB : plein
    right.level = 0; // silence

    expect(engine.readLevels()).toEqual([1, 0]);
  });

  it('ne crée la chaîne qu\'une seule fois, même après plusieurs pistes', () => {
    engine.load('blob:piste-1');
    engine.load('blob:piste-2');

    expect(FakeAudioContext.instances.length).toBe(1);
  });

  it('applique un réglage d\'égaliseur au bon filtre et le limite à ±12 dB', () => {
    engine.load('blob:piste-1');
    const [bass, mid] = FakeAudioContext.instances[0].filters;

    engine.setBand('mid', 6);
    engine.setBand('bass', -40);

    expect(mid.gain.value).toBe(6);
    expect(bass.gain.value).toBe(-12);
    expect(engine.eq()).toEqual({ bass: -12, mid: 6, treble: 0 });
  });

  it('garde les réglages faits avant la première piste', () => {
    engine.setBalance(-0.5);
    engine.setBand('treble', 3);

    engine.load('blob:piste-1');

    const context = FakeAudioContext.instances[0];
    expect(context.panner?.pan.value).toBe(-0.5);
    expect(context.filters[2].gain.value).toBe(3);
  });

  it('resetStudio() remet la balance au centre et l\'égaliseur à plat', () => {
    engine.load('blob:piste-1');
    engine.setBalance(1);
    engine.setBand('bass', 8);

    engine.resetStudio();

    expect(engine.balance()).toBe(0);
    expect(engine.eq()).toEqual({ bass: 0, mid: 0, treble: 0 });
    expect(FakeAudioContext.instances[0].panner?.pan.value).toBe(0);
  });

  // ---- Mission 6 : outils de pratique ----
  describe('pratique', () => {
    let audio: HTMLAudioElement & { preservesPitch?: boolean };
    let time = 0;

    beforeEach(() => {
      audio = (engine as unknown as { audio: HTMLAudioElement }).audio;
      // jsdom ne fait pas avancer la lecture : on contrôle currentTime nous-mêmes.
      time = 0;
      Object.defineProperty(audio, 'currentTime', { configurable: true, get: () => time, set: (v: number) => (time = v) });
      engine.duration.set(180);
    });

    it('setRate() change la vitesse sans changer la tonalité', () => {
      engine.setRate(0.72);
      expect(engine.rate()).toBe(0.7);
      expect(audio.playbackRate).toBe(0.7);
      expect(audio.defaultPlaybackRate).toBe(0.7);
      expect(audio.preservesPitch).toBe(true);
    });

    it('A puis B crée la boucle et revient à A', () => {
      time = 42;
      engine.setMarkA();
      expect(engine.markA()).toBe(42);
      time = 70;
      expect(engine.setMarkB()).toBe(true);
      expect(engine.loop()).toEqual({ start: 42, end: 70 });
      expect(engine.markA()).toBeNull();
      expect(time).toBe(42);
    });

    it('B refusé si la boucle fait moins d’une seconde, ou sans A', () => {
      expect(engine.setMarkB()).toBe(false);
      time = 10;
      engine.setMarkA();
      time = 10.4;
      expect(engine.setMarkB()).toBe(false);
      expect(engine.loop()).toBeNull();
    });

    it('arrivé à B, la lecture revient à A et compte les tours', () => {
      time = 42;
      engine.setMarkA();
      time = 70;
      engine.setMarkB();
      time = 55;
      engine.checkLoop();
      expect(time).toBe(55);
      time = 70.02;
      engine.checkLoop();
      expect(time).toBe(42);
      expect(engine.laps()).toBe(1);
    });

    it('entraîneur : +5 % à chaque tour, jusqu’à 100 %', () => {
      engine.setRate(0.9);
      engine.setTrainer(true);
      time = 0;
      engine.setMarkA();
      time = 10;
      engine.setMarkB();
      for (const expected of [0.95, 1, 1]) {
        time = 10;
        engine.checkLoop();
        expect(engine.rate()).toBe(expected);
      }
    });

    it('une nouvelle piste efface la boucle mais garde la vitesse', () => {
      engine.setRate(0.75);
      time = 0;
      engine.setMarkA();
      time = 5;
      engine.setMarkB();
      engine.load('blob:autre');
      expect(engine.loop()).toBeNull();
      expect(engine.rate()).toBe(0.75);
      expect(audio.playbackRate).toBe(0.75);
    });
  });
});
