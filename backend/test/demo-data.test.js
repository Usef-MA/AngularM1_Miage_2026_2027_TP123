/*
 * X1 « Comptes de démo » : plan des données et synthèse WAV (fonctions pures
 * de scripts/demo-data.mjs). Le script d'écriture en base n'est pas lancé ici.
 */
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import {
  COMMENTS, DEMO_LIKES, FRIENDS, SAMPLE_RATE, TRACKS,
  checkPlan, encodeWav, friendshipPairs, hoursBefore, loopSeconds, renderLoop, seedOf,
} from "../scripts/demo-data.mjs";

describe("X1 — plan des données", () => {
  test("trois amis : Sanaa, Amine, Karim, avec des emails .local", () => {
    assert.deepEqual(FRIENDS.map((f) => f.name), ["Sanaa", "Amine", "Karim"]);
    assert.ok(FRIENDS.every((f) => f.email.endsWith(".local")));
  });

  test("le plan est cohérent (propriétaires, prises, partages, commentaires, J'aime)", () => {
    assert.deepEqual(checkPlan(), []);
  });

  test("checkPlan repère les erreurs : commentaire sur une piste illisible, prise orpheline, tempo hors bornes", () => {
    const tracks = [
      { key: "a", owner: "sanaa", isPublic: false, bpm: 90 },
      { key: "b", owner: "karim", isPublic: true, basedOn: "zzz", bpm: 300 },
    ];
    const problems = checkPlan(tracks, [{ author: "amine", track: "a", time: 1, text: "ok" }], ["a"]);
    assert.equal(problems.length, 4);
  });

  test("chaque ami a des pistes publiques et en partage au moins une avec demo", () => {
    for (const { key } of FRIENDS) {
      const mine = TRACKS.filter((t) => t.owner === key);
      assert.ok(mine.some((t) => t.isPublic), `${key} : aucune piste publique`);
    }
    assert.ok(TRACKS.filter((t) => t.share?.includes("demo")).length >= 3);
  });

  test("tempos des deux côtés de 90 BPM (dunes et qalam), prises et activité présentes", () => {
    assert.ok(TRACKS.some((t) => t.bpm < 90) && TRACKS.some((t) => t.bpm >= 90));
    assert.ok(TRACKS.some((t) => t.basedOn && t.owner === "demo"));
    assert.ok(COMMENTS.length >= 5 && DEMO_LIKES.length >= 2);
  });

  test("amitiés : chacun avec demo, et les trois amis entre eux (6 liens distincts)", () => {
    const pairs = friendshipPairs();
    assert.equal(pairs.length, 6);
    assert.equal(new Set(pairs.map((p) => [...p].sort().join("-"))).size, 6);
  });

  test("hoursBefore : date dans le passé", () => {
    const now = new Date("2026-11-22T12:00:00Z");
    assert.equal(hoursBefore(now, 2).toISOString(), "2026-11-22T10:00:00.000Z");
  });
});

describe("X1 — boucles audio", () => {
  test("loopSeconds : un nombre entier de mesures, proche de 24 s", () => {
    const s = loopSeconds(96);
    assert.ok(Math.abs(s - 24) < 2.5);
    assert.ok(Math.abs((s * 96) / 240 - Math.round((s * 96) / 240)) < 1e-9);
  });

  test("renderLoop : déterministe, sans saturation, de la bonne durée", () => {
    const a = renderLoop({ bpm: 82, style: "pad", seed: seedOf("taliouine") });
    const b = renderLoop({ bpm: 82, style: "pad", seed: seedOf("taliouine") });
    assert.deepEqual(a, b);
    assert.equal(a.length, Math.round(loopSeconds(82) * SAMPLE_RATE));
    let peak = 0;
    for (const v of a) peak = Math.max(peak, Math.abs(v));
    assert.ok(peak <= 0.8001 && peak > 0.7);
  });

  test("le « doum » tombe sur chaque temps, quel que soit le style", () => {
    for (const [style, bpm] of [["pad", 74], ["chaabi", 124], ["gnaoua", 140]]) {
      const data = renderLoop({ bpm, style, seed: 7 });
      const energy = (from, to) => {
        let e = 0;
        for (let i = Math.max(0, from); i < to; i++) e += data[i] * data[i];
        return e;
      };
      const beat = (60 / bpm) * SAMPLE_RATE, win = Math.round(0.03 * SAMPLE_RATE);
      let louder = 0, beats = 0;
      for (let b = 1; b * beat + win < data.length; b++, beats++) {
        const at = Math.round(b * beat);
        if (energy(at, at + win) > energy(at - win, at)) louder++;
      }
      assert.ok(louder / beats > 0.9, `${style} : ${louder}/${beats} temps marqués`);
    }
  });

  test("encodeWav : en-tête RIFF PCM 16 bits mono, taille exacte", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 0.5]), 22050);
    assert.equal(wav.toString("ascii", 0, 4), "RIFF");
    assert.equal(wav.toString("ascii", 8, 12), "WAVE");
    assert.equal(wav.readUInt16LE(20), 1);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 22050);
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(wav.readUInt32LE(40), 8);
    assert.equal(wav.length, 52);
    assert.equal(wav.readInt16LE(46), 32767);
    assert.equal(wav.readInt16LE(48), -32767);
  });
});
