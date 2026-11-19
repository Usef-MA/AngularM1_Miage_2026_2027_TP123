/*
 * Mission 7 : envoi d'une « prise » enregistrée au micro.
 * - le format WebM (Chrome) est accepté, avec ou sans paramètre « ;codecs=opus » ;
 * - le champ basedOn relie la prise à sa piste d'origine, qui doit être accessible.
 * MongoDB est remplacé par des faux ; le fichier reçu est réellement écrit
 * par Multer puis supprimé à la fin du test.
 */
import test, { describe, before, after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { Track } from "../src/models/Track.js";

const USER_ID = new mongoose.Types.ObjectId().toString();
const BASE_ID = new mongoose.Types.ObjectId().toString();
const TOKEN = jwt.sign({ sub: USER_ID }, process.env.JWT_SECRET || "tp1-development-secret");
const UPLOADS = path.resolve("data/uploads");

let server, base;
before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
afterEach(() => mock.restoreAll());

/** Envoie une prise (quelques octets suffisent : le contenu n'est pas décodé). */
function sendTake(type, fields = {}) {
  const body = new FormData();
  body.append("audio", new Blob([new Uint8Array([26, 69, 223, 163])], { type }), "prise.webm");
  body.append("title", "Ma prise");
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  return fetch(base + "/api/tracks", { method: "POST", headers: { Authorization: `Bearer ${TOKEN}` }, body });
}

/** Faux Track.create qui renvoie un vrai document (pour toPublic) et note les données. */
function fakeCreate() {
  const created = [];
  mock.method(Track, "create", async (data) => {
    created.push(data);
    return new Track({ ...data, _id: new mongoose.Types.ObjectId() });
  });
  return created;
}

async function filesInUploads() {
  return new Set(await fs.readdir(UPLOADS));
}

describe("POST /api/tracks — prises (Mission 7)", () => {
  test("WebM accepté, « ;codecs=opus » retiré du type enregistré", async () => {
    const created = fakeCreate();
    const r = await sendTake("audio/webm;codecs=opus");
    assert.equal(r.status, 201);
    assert.equal(created[0].mimeType, "audio/webm");
    assert.equal(created[0].basedOn, null);
    assert.equal((await r.json()).basedOn, null);
    await fs.unlink(path.join(UPLOADS, created[0].storedName));
  });

  test("basedOn accessible : la prise est liée à la piste d'origine", async () => {
    const created = fakeCreate();
    const exists = mock.method(Track, "exists", async () => ({ _id: BASE_ID }));
    const r = await sendTake("audio/webm", { basedOn: BASE_ID });
    assert.equal(r.status, 201);
    assert.deepEqual(exists.mock.calls[0].arguments[0], {
      _id: BASE_ID,
      $or: [{ ownerId: USER_ID }, { isPublic: true }, { sharedWith: USER_ID }],
    });
    assert.equal(created[0].basedOn, BASE_ID);
    assert.equal((await r.json()).basedOn, BASE_ID);
    await fs.unlink(path.join(UPLOADS, created[0].storedName));
  });

  test("basedOn invalide ou inaccessible : 400 et fichier supprimé", async () => {
    const create = mock.method(Track, "create");
    mock.method(Track, "exists", async () => null);
    for (const basedOn of ["pas-un-id", BASE_ID]) {
      const before = await filesInUploads();
      const r = await sendTake("audio/webm", { basedOn });
      assert.equal(r.status, 400);
      assert.equal((await r.json()).message, "Piste d'origine inconnue");
      assert.deepEqual(await filesInUploads(), before);
    }
    assert.equal(create.mock.callCount(), 0);
  });

  test("un autre format (vidéo) reste refusé", async () => {
    const r = await sendTake("video/webm");
    assert.equal(r.status, 400);
  });

  test("le modèle expose basedOn (null par défaut)", () => {
    const t = new Track({ ownerId: USER_ID, title: "x", originalName: "x", storedName: "x", mimeType: "audio/webm", size: 1 });
    assert.equal(t.toPublic().basedOn, null);
    assert.equal(Track.schema.path("basedOn").options.ref, "Track");
  });
});
