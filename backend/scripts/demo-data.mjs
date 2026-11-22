/*
 * X1 « Comptes de démo » — fonctions pures, testées sans MongoDB :
 * - le plan des données (trois amis, leurs pistes, partages, prises,
 *   commentaires et « J'aime »), avec des dates étalées dans le passé ;
 * - la synthèse des boucles audio en WAV (aucun fichier sous droits : tout est
 *   calculé ici, comme les pads de la Table).
 */

export const DEMO_EMAIL = "demo@example.com";
export const SAMPLE_RATE = 22050;

/** Les trois amis de démo. Emails en .local : ils ne peuvent appartenir à personne. */
export const FRIENDS = [
  { key: "sanaa", name: "Sanaa", email: "sanaa@demo.darsout.local" },
  { key: "amine", name: "Amine", email: "amine@demo.darsout.local" },
  { key: "karim", name: "Karim", email: "karim@demo.darsout.local" },
];

/**
 * Pistes de démo. `owner` = clé d'un ami, ou "demo". `share` = destinataires
 * d'une piste privée. `basedOn` = clé de la piste d'origine (prise).
 * `hoursAgo` place la piste dans le passé, pour un fil d'activité crédible.
 * Les tempos encadrent 90 BPM : dunes (lent) et qalam (rapide) en lecture.
 */
export const TRACKS = [
  { key: "taliouine", owner: "sanaa", title: "Taliouine", bpm: 82, style: "pad", root: 220, isPublic: true, hoursAgo: 120 },
  { key: "nuit-fes", owner: "sanaa", title: "Nuit à Fès", bpm: 96, style: "chaabi", root: 196, isPublic: false, share: ["demo", "amine"], hoursAgo: 2 },
  { key: "safran", owner: "sanaa", title: "Safran du matin", bpm: 74, style: "pad", root: 247, isPublic: true, hoursAgo: 70 },
  { key: "derb-sultan", owner: "amine", title: "Derb Sultan", bpm: 124, style: "chaabi", root: 165, isPublic: true, hoursAgo: 50 },
  { key: "ghiwane", owner: "amine", title: "Ghiwane 2026", bpm: 108, style: "gnaoua", root: 147, isPublic: false, share: ["demo"], hoursAgo: 20 },
  { key: "amine-taliouine", owner: "amine", title: "Prise d'Amine sur Taliouine", bpm: 82, style: "pad", root: 220, isPublic: true, basedOn: "taliouine", hoursAgo: 30 },
  { key: "essaouira", owner: "karim", title: "Essaouira, vent du large", bpm: 68, style: "pad", root: 175, isPublic: true, hoursAgo: 96 },
  { key: "krakeb", owner: "karim", title: "Krakeb 140", bpm: 140, style: "gnaoua", root: 110, isPublic: true, hoursAgo: 8 },
  { key: "brouillon", owner: "karim", title: "Brouillon pour toi", bpm: 100, style: "chaabi", root: 131, isPublic: false, share: ["demo"], hoursAgo: 5 },
  // Une prise dans le compte démo, pour que « Mes prises » ne soit pas vide.
  { key: "demo-taliouine", owner: "demo", title: "Ma voix sur Taliouine", bpm: 82, style: "pad", root: 220, isPublic: false, share: ["sanaa", "amine"], basedOn: "taliouine", hoursAgo: 26 },
];

/** Commentaires horodatés (`time` en secondes dans la piste). "demo:latest" = la piste la plus récente de demo. */
export const COMMENTS = [
  { author: "sanaa", track: "demo-taliouine", time: 12, text: "Ta voix tombe pile sur le bendir", hoursAgo: 24 },
  { author: "amine", track: "demo-taliouine", time: 48, text: "le break est lourd", hoursAgo: 18 },
  { author: "karim", track: "demo:latest", time: 30, text: "Belle intro, garde-la", hoursAgo: 6 },
  { author: "karim", track: "taliouine", time: 20, text: "Ce pad, c'est le désert la nuit", hoursAgo: 100 },
  { author: "sanaa", track: "derb-sultan", time: 35, text: "Ce tempo donne envie de danser", hoursAgo: 40 },
  { author: "amine", track: "nuit-fes", time: 8, text: "On la joue ensemble samedi ?", hoursAgo: 1 },
];

/** « J'aime » du compte démo, pour que l'onglet « Aimées » ait du contenu. */
export const DEMO_LIKES = ["taliouine", "krakeb", "nuit-fes"];

/** Liens d'amitié : chacun avec demo, et les trois amis entre eux. */
export function friendshipPairs() {
  const keys = FRIENDS.map((f) => f.key);
  const pairs = keys.map((k) => ["demo", k]);
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) pairs.push([keys[i], keys[j]]);
  return pairs;
}

/** Date `hoursAgo` heures avant `now`. */
export function hoursBefore(now, hoursAgo) {
  return new Date(now.getTime() - hoursAgo * 3600 * 1000);
}

/**
 * Vérifie que le plan est cohérent : propriétaires connus, prises sur une
 * piste du plan, partages vers des comptes connus, commentaires sur une piste
 * que l'auteur peut lire. Renvoie la liste des problèmes (vide si tout va bien).
 */
export function checkPlan(tracks = TRACKS, comments = COMMENTS, likes = DEMO_LIKES) {
  const people = new Set(["demo", ...FRIENDS.map((f) => f.key)]);
  const byKey = new Map(tracks.map((t) => [t.key, t]));
  const problems = [];
  const canRead = (who, t) => t.owner === who || t.isPublic || (t.share ?? []).includes(who);
  for (const t of tracks) {
    if (!people.has(t.owner)) problems.push(`${t.key} : propriétaire inconnu`);
    if (t.basedOn && !byKey.has(t.basedOn)) problems.push(`${t.key} : piste d'origine inconnue`);
    if (t.isPublic && t.share?.length) problems.push(`${t.key} : publique et partagée`);
    for (const who of t.share ?? []) if (!people.has(who) || who === t.owner) problems.push(`${t.key} : partage invalide (${who})`);
    if (!(t.bpm >= 40 && t.bpm <= 220)) problems.push(`${t.key} : tempo hors bornes`);
  }
  for (const c of comments) {
    if (c.track === "demo:latest") continue;
    const t = byKey.get(c.track);
    if (!t) problems.push(`commentaire de ${c.author} : piste inconnue`);
    else if (!canRead(c.author, t)) problems.push(`commentaire de ${c.author} sur ${c.track} : piste illisible`);
    if (c.text.length < 1 || c.text.length > 500) problems.push(`commentaire de ${c.author} : longueur`);
  }
  for (const key of likes) {
    const t = byKey.get(key);
    if (!t || !canRead("demo", t)) problems.push(`J'aime ${key} : piste illisible pour demo`);
  }
  return problems;
}

// --------------------------------------------------------------- Synthèse audio

/** Générateur pseudo-aléatoire mulberry32 (même graine = même son). */
export function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Graine stable tirée d'un texte (FNV-1a 32 bits). */
export function seedOf(text) {
  let h = 2166136261;
  for (const ch of text) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Ajoute un son à `out` à partir de l'échantillon `start` ; `voice(t)` renvoie l'amplitude à t secondes. */
function addVoice(out, start, seconds, voice) {
  const n = Math.min(out.length - start, Math.round(seconds * SAMPLE_RATE));
  for (let i = 0; i < n; i++) out[start + i] += voice(i / SAMPLE_RATE);
}

/** Durée (en secondes) arrondie à un nombre entier de mesures de 4 temps. */
export function loopSeconds(bpm, approxSeconds = 24) {
  const bar = (4 * 60) / bpm;
  return Math.max(1, Math.round(approxSeconds / bar)) * bar;
}

/**
 * Calcule une boucle mono : « doum » grave sur chaque temps (toujours, pour
 * que le tempo soit net), puis selon le style :
 * - pad : nappe d'accord mineur qui respire lentement (pour les dunes) ;
 * - chaabi : « tek » de darbouka sur les contretemps et basse pincée ;
 * - gnaoua : qraqeb métalliques en triolets et basse de guembri.
 */
export function renderLoop({ bpm, style = "pad", root = 220, seconds, seed = 1 }) {
  const duration = seconds ?? loopSeconds(bpm);
  const out = new Float32Array(Math.round(duration * SAMPLE_RATE));
  const beat = 60 / bpm;
  const beats = Math.floor(duration / beat);
  const r = mulberry32(seed);
  const noise = () => r() * 2 - 1;
  const at = (s) => Math.round(s * SAMPLE_RATE);
  // Gamme mineure pentatonique : demi-tons depuis la fondamentale.
  const scale = [0, 3, 5, 7, 10, 12];
  const note = (step) => root * Math.pow(2, scale[step % scale.length] / 12);

  for (let b = 0; b < beats; b++) {
    const t0 = b * beat;
    // Doum : sinus qui descend de 90 à 45 Hz, enveloppe courte.
    addVoice(out, at(t0), 0.35, (t) => 0.9 * Math.sin(2 * Math.PI * (45 * t + 45 * 0.06 * (1 - Math.exp(-t / 0.06)))) * Math.exp(-t / 0.09));

    if (style === "chaabi") {
      addVoice(out, at(t0 + beat / 2), 0.08, (t) => 0.35 * noise() * Math.exp(-t / 0.018));
      if (b % 2 === 0) {
        const f = note(Math.floor(r() * 4));
        addVoice(out, at(t0), beat * 0.9, (t) => 0.32 * (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(4 * Math.PI * f * t)) * Math.exp(-t / 0.25));
      }
    } else if (style === "gnaoua") {
      for (let k = 0; k < 3; k++) {
        const hit = t0 + (k * beat) / 3;
        addVoice(out, at(hit), 0.05, (t) => (k === 0 ? 0.32 : 0.2) * noise() * Math.sin(2 * Math.PI * 3200 * t) * Math.exp(-t / 0.012));
      }
      const f = note([0, 0, 2, 3][b % 4]) / 2;
      addVoice(out, at(t0), beat * 0.8, (t) => 0.4 * Math.tanh(2 * Math.sin(2 * Math.PI * f * t)) * Math.exp(-t / 0.2));
    }
  }

  if (style === "pad") {
    // Nappe : trois notes légèrement désaccordées, qui respirent sur 2 mesures.
    const chord = [note(0), note(1), note(3)];
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      const swell = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / (8 * beat));
      let v = 0;
      for (const f of chord) v += Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.003 * t);
      out[i] += 0.05 * swell * v;
    }
  }

  // Normalisation à 0,8 : jamais de saturation.
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] *= 0.8 / peak;
  return out;
}

/** Encode des échantillons mono (-1 à 1) en WAV PCM 16 bits. */
export function encodeWav(samples, sampleRate = SAMPLE_RATE) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // taille du bloc fmt
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // octets par seconde
  buffer.writeUInt16LE(2, 32); // octets par échantillon
  buffer.writeUInt16LE(16, 34); // bits
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buffer;
}
