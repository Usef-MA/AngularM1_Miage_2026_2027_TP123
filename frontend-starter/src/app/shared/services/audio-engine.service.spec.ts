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
  next?: unknown;
  constructor(readonly kind: string) {}
  connect<T>(node: T): T {
    this.next = node;
    return node;
  }
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  readonly destination = new FakeNode('destination');
  source?: FakeNode;
  readonly filters: FakeNode[] = [];
  panner?: FakeNode;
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
    return new FakeNode('gain');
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
    for (let node: FakeNode | undefined = context.source; node; node = node.next as FakeNode | undefined) {
      chain.push(node.kind === 'filter' ? node.type : node.kind);
    }
    expect(chain).toEqual(['source', 'lowshelf', 'peaking', 'highshelf', 'panner', 'gain', 'destination']);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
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
});
