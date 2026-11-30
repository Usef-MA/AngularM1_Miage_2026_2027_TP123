import { AMP_MODELS, baseType, isGuitarModel, micConstraints, distortionCurve, makeupGain, pickRecordingType, takeFileName, takeTitle, toneFrequency } from './amp';

describe('amp (simulateur d’ampli)', () => {
  it('distortionCurve : courbe en S, symétrique, de -1 à 1', () => {
    const curve = distortionCurve(0.5, 101);
    expect(curve).toHaveLength(101);
    expect(curve[0]).toBeCloseTo(-1);
    expect(curve[50]).toBeCloseTo(0);
    expect(curve[100]).toBeCloseTo(1);
    expect(curve[25]).toBeCloseTo(-curve[75]);
  });

  it('plus de drive = crêtes plus écrasées (un signal faible ressort plus fort)', () => {
    const quiet = 60; // x ≈ 0,2
    expect(distortionCurve(0.9, 101)[quiet]).toBeGreaterThan(distortionCurve(0.1, 101)[quiet]);
    expect(distortionCurve(0, 101)[quiet]).toBeCloseTo(0.2); // drive 0 : son intact
  });

  it('toneFrequency : 1,2 kHz (sourd) à 7 kHz (brillant), bornée', () => {
    expect(toneFrequency(0)).toBe(1200);
    expect(toneFrequency(1)).toBe(7000);
    expect(toneFrequency(5)).toBe(7000);
    expect(toneFrequency(0.5)).toBeGreaterThan(1200);
  });

  it('makeupGain baisse le volume quand la saturation monte', () => {
    expect(makeupGain(0)).toBe(1);
    expect(makeupGain(1)).toBeLessThan(makeupGain(0.3));
  });

  it('trois sons : Clean < Crunch < Disto en saturation', () => {
    expect(AMP_MODELS.clean.settings.drive).toBeLessThan(AMP_MODELS.crunch.settings.drive);
    expect(AMP_MODELS.crunch.settings.drive).toBeLessThan(AMP_MODELS.disto.settings.drive);
  });

  it('pickRecordingType : Ogg, puis MP4, puis WebM selon le navigateur', () => {
    expect(pickRecordingType(() => true)).toBe('audio/ogg;codecs=opus');
    expect(pickRecordingType((t) => t.startsWith('audio/webm'))).toBe('audio/webm;codecs=opus');
    expect(pickRecordingType(() => false)).toBeNull();
  });

  it('baseType, takeFileName et takeTitle', () => {
    expect(baseType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(takeFileName('audio/webm;codecs=opus')).toBe('prise.webm');
    expect(takeFileName('audio/mp4')).toBe('prise.m4a');
    expect(takeTitle('Blues en La', new Date(2026, 10, 19, 14, 5))).toBe('Prise — Blues en La (19/11 14:05)');
  });
});

describe('voix ou guitare (rendu : plus de larsen)', () => {
  it('la voix garde l\'annulation d\'écho, la guitare la coupe', () => {
    expect(micConstraints('voice')).toEqual({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
    expect(micConstraints('crunch')).toEqual({ echoCancellation: false, noiseSuppression: false, autoGainControl: false });
  });

  it('seuls Clean, Crunch et Disto sont des sons d\'ampli guitare', () => {
    expect(isGuitarModel('voice')).toBe(false);
    expect((['clean', 'crunch', 'disto'] as const).every(isGuitarModel)).toBe(true);
  });
});
