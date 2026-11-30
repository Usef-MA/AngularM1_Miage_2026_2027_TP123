import { RHYTHMS } from './rhythms';
import {
  barPercent,
  COUNT_IN,
  countInBeat,
  percHits,
  echoTime,
  encodeWav,
  exportFormat,
  FX_PRESETS,
  fxSchedule,
  hasFx,
  matchPreset,
  mixLength,
  selectionFromDrag,
  voiceStart,
  wavSize,
  wetAt,
} from './studio-mix';

describe('studio-mix (Studio v2)', () => {
  it('les préréglages sont reconnus, « Sec » n\'a aucun effet et l\'ampli guitare est coupé par défaut', () => {
    expect(matchPreset(FX_PRESETS.riad.fx)).toBe('riad');
    expect(matchPreset({ reverb: 0.3, echo: 0, radio: false, drive: 0 })).toBeNull();
    expect(hasFx(FX_PRESETS.sec.fx)).toBe(false);
    expect(Object.values(FX_PRESETS).filter((p) => p.fx.drive > 0).map((p) => p.label)).toEqual(['Ampli guitare']);
  });

  it('selectionFromDrag : dans les deux sens, bornée à la piste, et un simple clic ne sélectionne rien', () => {
    expect(selectionFromDrag(100, 300, 1000, 60)).toEqual({ start: 6, end: 18 });
    expect(selectionFromDrag(300, 100, 1000, 60)).toEqual({ start: 6, end: 18 });
    expect(selectionFromDrag(-50, 2000, 1000, 60)).toEqual({ start: 0, end: 60 });
    expect(selectionFromDrag(100, 102, 1000, 60)).toBeNull();
    expect(selectionFromDrag(0, 10, 0, 60)).toBeNull();
  });

  it('fxSchedule et wetAt : effets partout, ou seulement pendant la sélection', () => {
    expect(fxSchedule('all', { start: 5, end: 9 })).toEqual([{ time: 0, wet: 1 }]);
    const steps = fxSchedule('selection', { start: 5, end: 9 });
    expect([0, 4.9, 5, 8.9, 9, 30].map((t) => wetAt(steps, t))).toEqual([0, 0, 1, 1, 0, 0]);
    expect(fxSchedule('selection', null)).toEqual([{ time: 0, wet: 1 }]);
  });

  it('voiceStart : attend le début de la voix, ou reprend au bon endroit dedans', () => {
    expect(voiceStart(0, 0)).toEqual({ delay: 0, at: 0 });
    expect(voiceStart(10, 0)).toEqual({ delay: 0, at: 10 });
    expect(voiceStart(0, -0.12)).toEqual({ delay: 0, at: 0.12 }); // micro en retard : on avance la voix
    expect(voiceStart(1, 3)).toEqual({ delay: 2, at: 0 });
  });

  it('mixLength : fin de la voix + queue d\'effets, sans dépasser l\'instru', () => {
    expect(mixLength(200, 30, 0)).toBe(32);
    expect(mixLength(31, 30, 0)).toBe(31);
    expect(mixLength(200, 0, 0)).toBe(200);
  });

  it('exportFormat garde la meilleure qualité qui passe sous la limite d\'envoi', () => {
    expect(exportFormat(60)).toEqual({ channels: 2, sampleRate: 44100 });
    expect(exportFormat(200)).toEqual({ channels: 1, sampleRate: 44100 });
    expect(exportFormat(320)).toEqual({ channels: 1, sampleRate: 22050 });
    expect(wavSize(1, 2, 44100)).toBe(44 + 44100 * 4);
  });

  it('encodeWav écrit un en-tête WAV valide et des échantillons 16 bits entrelacés', () => {
    const left = new Float32Array([0, 1, -1]);
    const right = new Float32Array([0.5, 2, -2]); // hors limites : écrêté
    const view = new DataView(encodeWav([left, right], 8000));
    const text = (o: number, n: number) => String.fromCharCode(...Array.from({ length: n }, (_, i) => view.getUint8(o + i)));
    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 4)).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint32(40, true)).toBe(12);
    expect(view.byteLength).toBe(56);
    const samples = Array.from({ length: 6 }, (_, i) => view.getInt16(44 + i * 2, true));
    expect(samples).toEqual([0, 16383, 32767, 32767, -32768, -32768]);
  });

  it('écho et décompte calés sur le tempo de l\'instru', () => {
    expect(echoTime(100)).toBe(0.3);
    expect(echoTime(null)).toBe(0.3);
    expect(echoTime(20)).toBe(1);
    expect(countInBeat(120)).toBe(0.5);
    expect(countInBeat(undefined)).toBe(0.6);
  });

  it('le décompte se joue à la darbouka et finit sur « Yallah »', () => {
    expect(COUNT_IN.map((b) => b.id)).toEqual(['doum', 'tek', 'tek', 'doum']);
    expect(COUNT_IN[3].word).toBe('Yallah');
  });

  it('percHits place les coups du rythme au tempo de l\'instru, à partir de n\'importe où', () => {
    const maqsum = RHYTHMS.find((r) => r.id === 'maqsum')!;
    // 120 BPM, 16 pas par mesure : un pas = 0,125 s ; une mesure = 2 s.
    const bar = percHits(maqsum, 120, 0, 2);
    expect(bar.filter((h) => h.id === 'doum').map((h) => h.time)).toEqual([0, 1]);
    expect(bar.filter((h) => h.id === 'qraqeb')).toHaveLength(8);
    // Reprise au milieu : rien avant `from`, et la grille continue (doum de la 2ᵉ mesure à 2 s).
    const later = percHits(maqsum, 120, 1.5, 2.6);
    expect(later.every((h) => h.time >= 1.5 && h.time < 2.6)).toBe(true);
    expect(later.some((h) => h.id === 'doum' && h.time === 2)).toBe(true);
    // Décalage de la grille : tout glisse d'autant.
    expect(percHits(maqsum, 120, 0, 2, 0.25).filter((h) => h.id === 'doum').map((h) => h.time)).toEqual([0.25, 1.25]);
  });

  it('barPercent : largeur d\'une mesure sur la timeline', () => {
    expect(barPercent(120, 100)).toBe(2);
    expect(barPercent(null, 100)).toBe(0);
  });
});
