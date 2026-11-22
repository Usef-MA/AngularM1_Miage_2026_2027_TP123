/*
 * X1 « Comptes de démo » : crée trois amis (Sanaa, Amine, Karim) liés au
 * compte demo@example.com, avec des pistes publiques et partagées, des prises,
 * des commentaires horodatés et des « J'aime », datés dans le passé pour que
 * le fil d'activité (Halqa) ait l'air vivant.
 *
 * Usage (depuis backend/, avec le .env qui contient MONGODB_URI) :
 *   DEMO_FRIENDS_PASSWORD=... npm run seed:demo
 *
 * Le script écrit directement avec Mongoose (et non via l'API) parce que
 * l'API ne permet pas, à juste titre, de choisir la date d'une piste.
 *
 * Rejouable : au début, tout ce que le script avait créé est retiré (pistes et
 * fichiers des trois amis, leurs commentaires, la prise de démo, les « J'aime »
 * qui pointaient dessus), puis recréé. Les autres données de demo ne sont pas
 * touchées. Le mot de passe vient de l'environnement, jamais du code ni des logs.
 */
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { User } from "../src/models/User.js";
import { Track } from "../src/models/Track.js";
import { Friendship } from "../src/models/Friendship.js";
import { Comment } from "../src/models/Comment.js";
import { Like } from "../src/models/Like.js";
import {
  COMMENTS, DEMO_EMAIL, DEMO_LIKES, FRIENDS, TRACKS,
  checkPlan, encodeWav, friendshipPairs, hoursBefore, renderLoop, seedOf,
} from "./demo-data.mjs";

const UPLOADS = path.resolve("data/uploads");
const PASSWORD = process.env.DEMO_FRIENDS_PASSWORD;

if (!process.env.MONGODB_URI) {
  console.error("[seed-demo] MONGODB_URI manque : lancer depuis backend/ avec « npm run seed:demo »");
  process.exit(1);
}
const problems = checkPlan();
if (problems.length) {
  console.error("[seed-demo] Plan de données incohérent :", problems);
  process.exit(1);
}

/** Supprime un fichier audio ; un fichier déjà absent n'est pas une erreur. */
async function removeFile(storedName) {
  try {
    await fs.unlink(path.join(UPLOADS, storedName));
  } catch (error) {
    if (error.code !== "ENOENT") console.error(`[seed-demo] Fichier non supprimé : ${storedName}`, error);
  }
}

/** Retrouve un ami de démo, ou le crée (le mot de passe est alors obligatoire). */
async function ensureFriend({ name, email }) {
  const existing = await User.findOne({ email });
  if (existing) return existing;
  if (!PASSWORD || PASSWORD.length < 8) {
    throw new Error("DEMO_FRIENDS_PASSWORD (8 caractères au moins) est nécessaire pour créer les comptes de démo");
  }
  const user = await User.create({ name, email, password: PASSWORD });
  console.log(`[seed-demo] Compte créé : ${name} <${email}>`);
  return user;
}

/** Retire tout ce qu'un passage précédent du script avait créé. */
async function cleanup(demo, friends) {
  const friendIds = friends.map((f) => f._id);
  const old = await Track.find({ ownerId: { $in: friendIds } }).select("+storedName").lean();
  const oldIds = old.map((t) => t._id);
  // Les prises de demo posées sur une piste de démo disparaîtraient sans leur origine.
  const demoTakes = await Track.find({ ownerId: demo._id, basedOn: { $in: oldIds } }).select("+storedName").lean();
  const allIds = [...oldIds, ...demoTakes.map((t) => t._id)];

  await Promise.all([...old, ...demoTakes].map((t) => removeFile(t.storedName)));
  const [tracks, comments, likes, links] = await Promise.all([
    Track.deleteMany({ _id: { $in: allIds } }),
    Comment.deleteMany({ $or: [{ authorId: { $in: friendIds } }, { trackId: { $in: allIds } }] }),
    Like.deleteMany({ trackId: { $in: allIds } }),
    Friendship.deleteMany({ $or: [{ requester: { $in: friendIds } }, { recipient: { $in: friendIds } }] }),
  ]);
  console.log(
    `[seed-demo] Nettoyage : ${tracks.deletedCount} piste(s), ${comments.deletedCount} commentaire(s), ` +
      `${likes.deletedCount} « J'aime », ${links.deletedCount} lien(s) d'amitié`,
  );
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("[seed-demo] Connecté à MongoDB");
  await fs.mkdir(UPLOADS, { recursive: true });

  const demo = await User.findOne({ email: DEMO_EMAIL });
  if (!demo) throw new Error(`Compte ${DEMO_EMAIL} introuvable : démarrer l'API une fois pour le créer`);
  const friends = [];
  for (const friend of FRIENDS) friends.push(await ensureFriend(friend));
  const people = { demo, ...Object.fromEntries(FRIENDS.map((f, i) => [f.key, friends[i]])) };

  await cleanup(demo, friends);
  const now = new Date();

  // Amitiés acceptées, datées d'une semaine.
  for (const [a, b] of friendshipPairs()) {
    const at = hoursBefore(now, 24 * 7);
    await new Friendship({ requester: people[b]._id, recipient: people[a]._id, status: "accepted", createdAt: at, updatedAt: at }).save({ timestamps: false });
  }

  // Pistes : boucle calculée, écrite dans le dossier des uploads, puis métadonnées.
  const ids = {};
  for (const plan of TRACKS) {
    const wav = encodeWav(renderLoop({ bpm: plan.bpm, style: plan.style, root: plan.root, seed: seedOf(plan.key) }));
    const storedName = `${crypto.randomUUID()}.wav`;
    await fs.writeFile(path.join(UPLOADS, storedName), wav);
    const at = hoursBefore(now, plan.hoursAgo);
    const track = new Track({
      ownerId: people[plan.owner]._id,
      title: plan.title,
      originalName: `${plan.key}.wav`,
      storedName,
      mimeType: "audio/wav",
      size: wav.length,
      isPublic: plan.isPublic,
      basedOn: plan.basedOn ? ids[plan.basedOn] : null,
      sharedWith: (plan.share ?? []).map((who) => people[who]._id),
      bpm: plan.bpm,
      createdAt: at,
      updatedAt: at,
    });
    await track.save({ timestamps: false });
    ids[plan.key] = track._id;
    console.log(`[seed-demo] Piste : ${plan.title} (${people[plan.owner].name}, ${plan.bpm} BPM, ${plan.isPublic ? "publique" : "privée"})`);
  }

  // « demo:latest » = la piste importée la plus récente de demo (hors prises), s'il en a une.
  const latest = await Track.findOne({ ownerId: demo._id, basedOn: null }).sort({ createdAt: -1 }).lean();
  let comments = 0;
  for (const c of COMMENTS) {
    const trackId = c.track === "demo:latest" ? latest?._id : ids[c.track];
    if (!trackId) {
      console.log(`[seed-demo] Commentaire de ${c.author} ignoré : demo n'a pas encore de piste importée`);
      continue;
    }
    const at = hoursBefore(now, c.hoursAgo);
    await new Comment({ trackId, authorId: people[c.author]._id, time: c.time, text: c.text, createdAt: at, updatedAt: at }).save({ timestamps: false });
    comments++;
  }

  for (const key of DEMO_LIKES) {
    await Like.updateOne({ userId: demo._id, trackId: ids[key] }, { $setOnInsert: { userId: demo._id, trackId: ids[key] } }, { upsert: true });
  }

  console.log(
    `[seed-demo] Terminé : ${FRIENDS.length} amis, ${TRACKS.length} pistes, ${comments} commentaire(s), ${DEMO_LIKES.length} « J'aime » pour demo.`,
  );
}

try {
  await main();
} catch (error) {
  console.error("[seed-demo] Échec", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
