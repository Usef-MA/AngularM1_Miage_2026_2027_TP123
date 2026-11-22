/*
 * Dar Sout : « J'aime » enregistrés dans le compte. MongoDB est remplacé par
 * des faux (mock de node:test), comme dans social.test.js.
 */
import test, { describe, before, after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { Track } from "../src/models/Track.js";
import { Like } from "../src/models/Like.js";
import { accessFilter } from "../src/social.js";
import { orderLikedTracks } from "../src/likes.js";

const id = () => new mongoose.Types.ObjectId().toString();
const ME = id();
const KARIM = id();
const TRACK = id();
const TOKEN = jwt.sign({ sub: ME }, process.env.JWT_SECRET || "tp1-development-secret");

let server, base;
before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
afterEach(() => mock.restoreAll());

function call(path, method = "GET", token = TOKEN) {
  return fetch(base + path, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} });
}

function chain(docs) {
  const q = {};
  for (const name of ["sort", "skip", "limit", "select", "populate"]) q[name] = () => q;
  q.lean = async () => docs;
  q.then = (resolve, reject) => Promise.resolve(docs).then(resolve, reject);
  return q;
}

describe("J'aime — fonction pure", () => {
  test("orderLikedTracks : ordre des « J'aime », pistes inaccessibles retirées", () => {
    const a = { _id: "a", title: "A" }, c = { _id: "c", title: "C" };
    const likes = [{ trackId: "c", createdAt: 3 }, { trackId: "b", createdAt: 2 }, { trackId: "a", createdAt: 1 }];
    assert.deepEqual(orderLikedTracks(likes, [a, c]), [{ track: c, likedAt: 3 }, { track: a, likedAt: 1 }]);
    assert.deepEqual(orderLikedTracks([], [a]), []);
  });
});

describe("J'aime — routes", () => {
  test("sans jeton : 401 sur les quatre routes", async () => {
    for (const [path, method] of [["/api/likes"], ["/api/likes/ids"], [`/api/tracks/${TRACK}/like`, "PUT"], [`/api/tracks/${TRACK}/like`, "DELETE"]]) {
      assert.equal((await call(path, method, null)).status, 401);
    }
  });

  test("aimer : 404 si la piste est inconnue, invalide ou inaccessible", async () => {
    assert.equal((await call("/api/tracks/pas-un-id/like", "PUT")).status, 404);
    const exists = mock.method(Track, "exists", async () => null);
    const upsert = mock.method(Like, "updateOne", async () => ({}));
    assert.equal((await call(`/api/tracks/${TRACK}/like`, "PUT")).status, 404);
    assert.deepEqual(exists.mock.calls[0].arguments[0], { _id: TRACK, ...accessFilter(ME) });
    assert.equal(upsert.mock.callCount(), 0);
  });

  test("aimer une piste accessible : 200, upsert sans doublon", async () => {
    mock.method(Track, "exists", async () => ({ _id: TRACK }));
    const upsert = mock.method(Like, "updateOne", async () => ({}));
    const res = await call(`/api/tracks/${TRACK}/like`, "PUT");
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { trackId: TRACK, liked: true });
    const [filter, update, options] = upsert.mock.calls[0].arguments;
    assert.deepEqual(filter, { userId: ME, trackId: TRACK });
    assert.deepEqual(update, { $setOnInsert: { userId: ME, trackId: TRACK } });
    assert.equal(options.upsert, true);
  });

  test("ne plus aimer : 204, seulement mon « J'aime » ; id invalide 404", async () => {
    const del = mock.method(Like, "deleteOne", async () => ({ deletedCount: 0 }));
    assert.equal((await call(`/api/tracks/${TRACK}/like`, "DELETE")).status, 204);
    assert.deepEqual(del.mock.calls[0].arguments[0], { userId: ME, trackId: TRACK });
    assert.equal((await call("/api/tracks/xyz/like", "DELETE")).status, 404);
  });

  test("identifiants : les pistes aimées de l'utilisateur, en texte", async () => {
    const find = mock.method(Like, "find", () => chain([{ trackId: new mongoose.Types.ObjectId(TRACK) }]));
    assert.deepEqual(await (await call("/api/likes/ids")).json(), [TRACK]);
    assert.deepEqual(find.mock.calls[0].arguments[0], { userId: ME });
  });

  test("pistes aimées : accessibles seulement, dans l'ordre des « J'aime », avec le nom du propriétaire", async () => {
    const OLD = id();
    mock.method(Like, "find", () => chain([
      { trackId: TRACK, createdAt: "2026-11-22T10:00:00.000Z" },
      { trackId: id(), createdAt: "2026-11-21T10:00:00.000Z" }, // partage arrêté : absente de Track.find
      { trackId: OLD, createdAt: "2026-11-20T10:00:00.000Z" },
    ]));
    const find = mock.method(Track, "find", () => chain([
      { _id: OLD, title: "Mienne", ownerId: { _id: ME, name: "Moi" }, sharedWith: [KARIM], isPublic: false },
      { _id: TRACK, title: "Nuit à Fès", ownerId: { _id: KARIM, name: "Karim" }, sharedWith: [ME, id()], isPublic: false, bpm: 82 },
    ]));
    const body = await (await call("/api/likes?limit=5")).json();
    assert.deepEqual(find.mock.calls[0].arguments[0].$or, accessFilter(ME).$or);
    assert.equal(body.total, 2);
    assert.deepEqual(body.items.map((t) => t.title), ["Nuit à Fès", "Mienne"]);
    assert.equal(body.items[0].ownerName, "Karim");
    assert.equal(body.items[0].bpm, 82);
    assert.equal(body.items[0].likedAt, "2026-11-22T10:00:00.000Z");
    assert.equal("sharedWith" in body.items[0], false); // pas ma piste : destinataires cachés
    assert.deepEqual(body.items[1].sharedWith, [KARIM]);
  });

  test("supprimer une piste retire aussi ses « J'aime »", async () => {
    const doc = { _id: TRACK, id: TRACK, storedName: "absent-pour-le-test.mp3" };
    mock.method(Track, "findOneAndDelete", () => ({ select: async () => doc }));
    const del = mock.method(Like, "deleteMany", async () => ({ deletedCount: 2 }));
    await call(`/api/tracks/${TRACK}`, "DELETE");
    assert.deepEqual(del.mock.calls[0].arguments[0], { trackId: TRACK });
  });
});
