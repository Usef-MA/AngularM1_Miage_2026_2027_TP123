/*
 * Mini-projet Mission 4 : visibilité des pistes et recherche des pistes publiques.
 * Les tests n'utilisent pas MongoDB : les méthodes Mongoose appelées par les
 * routes sont remplacées par des faux (mock) qui enregistrent leurs arguments.
 */
import test, { describe, before, after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { Track } from "../src/models/Track.js";
import {
  parsePagination,
  escapeRegex,
  normalizeSearch,
  buildPublicFilter,
  pageResult,
  MAX_SEARCH_LENGTH,
} from "../src/lib/track-queries.js";

const USER_ID = new mongoose.Types.ObjectId().toString();
const OTHER_ID = new mongoose.Types.ObjectId().toString();
const TRACK_ID = new mongoose.Types.ObjectId().toString();

// Même secret par défaut que app.js quand JWT_SECRET n'est pas défini.
const TOKEN = jwt.sign(
  { sub: USER_ID, email: "me@example.com" },
  process.env.JWT_SECRET || "tp1-development-secret",
);

let server, base;

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
afterEach(() => mock.restoreAll());

/** Appelle l'API avec le JWT de l'utilisateur de test. */
function call(path, options = {}) {
  return fetch(base + path, {
    ...options,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
}

/**
 * Faux résultat de Track.find() : chaque méthode (sort, skip…) note son
 * argument et renvoie la même chaîne ; lean() renvoie les documents.
 */
function fakeQuery(docs) {
  const calls = {};
  const chain = {};
  for (const name of ["sort", "skip", "limit", "select", "populate"]) {
    chain[name] = (...args) => {
      calls[name] = args;
      return chain;
    };
  }
  chain.lean = async () => docs;
  return { chain, calls };
}

describe("track-queries (fonctions pures)", () => {
  test("parsePagination : valeurs par défaut, bornes et nombres décimaux", () => {
    assert.deepEqual(parsePagination({}), { page: 1, limit: 5 });
    assert.deepEqual(parsePagination({ page: "3", limit: "10" }), { page: 3, limit: 10 });
    assert.deepEqual(parsePagination({ page: "-4", limit: "500" }), { page: 1, limit: 20 });
    assert.deepEqual(parsePagination({ page: "abc", limit: "2.7" }), { page: 1, limit: 2 });
  });

  test("escapeRegex : les caractères spéciaux deviennent littéraux", () => {
    assert.equal(escapeRegex("a.b*(c)"), "a\\.b\\*\\(c\\)");
    assert.ok(new RegExp(escapeRegex("(solo")).test("mon (solo"));
  });

  test("normalizeSearch : espaces retirés, non-chaîne ignorée, trop long refusé", () => {
    assert.equal(normalizeSearch("  blues  "), "blues");
    assert.equal(normalizeSearch(undefined), "");
    assert.equal(normalizeSearch(["a", "b"]), "");
    assert.equal(normalizeSearch("x".repeat(MAX_SEARCH_LENGTH)), "x".repeat(MAX_SEARCH_LENGTH));
    assert.equal(normalizeSearch("x".repeat(MAX_SEARCH_LENGTH + 1)), null);
  });

  test("buildPublicFilter : toujours isPublic, titre insensible à la casse", () => {
    assert.deepEqual(buildPublicFilter(""), { isPublic: true });
    assert.deepEqual(buildPublicFilter("Blues.mp3"), {
      isPublic: true,
      title: { $regex: "Blues\\.mp3", $options: "i" },
    });
  });

  test("pageResult : au moins une page, arrondi supérieur", () => {
    assert.equal(pageResult([], 1, 5, 0).pages, 1);
    assert.equal(pageResult([], 1, 5, 11).pages, 3);
  });
});

describe("modèle Track", () => {
  test("une nouvelle piste est privée par défaut et toPublic expose isPublic", () => {
    const track = new Track({
      ownerId: USER_ID,
      title: "Blues",
      originalName: "b.mp3",
      storedName: "x.mp3",
      mimeType: "audio/mpeg",
      size: 42,
    });
    assert.equal(track.isPublic, false);
    assert.equal(track.toPublic().isPublic, false);
    assert.equal("storedName" in track.toPublic(), false);
  });

  test("un index { isPublic, createdAt } existe pour « Découvrir »", () => {
    const keys = Track.schema.indexes().map(([fields]) => JSON.stringify(fields));
    assert.ok(keys.includes(JSON.stringify({ isPublic: 1, createdAt: -1 })));
  });
});

describe("GET /api/tracks/public", () => {
  test("401 sans JWT", async () => {
    const r = await fetch(base + "/api/tracks/public");
    assert.equal(r.status, 401);
  });

  test("400 si la recherche dépasse 100 caractères, sans requête MongoDB", async () => {
    const find = mock.method(Track, "find");
    const r = await call(`/api/tracks/public?q=${"x".repeat(101)}`);
    assert.equal(r.status, 400);
    assert.equal(find.mock.callCount(), 0);
  });

  test("liste les pistes publiques récentes avec le nom du propriétaire", async () => {
    const { chain, calls } = fakeQuery([
      {
        _id: TRACK_ID,
        ownerId: { _id: OTHER_ID, name: "Jimi" },
        title: "Blues en La",
        mimeType: "audio/mpeg",
        size: 10,
        isPublic: true,
      },
      { _id: OTHER_ID, ownerId: null, title: "Orpheline", isPublic: true },
    ]);
    const find = mock.method(Track, "find", () => chain);
    const count = mock.method(Track, "countDocuments", async () => 7);

    const r = await call("/api/tracks/public?page=2&limit=2");
    assert.equal(r.status, 200);
    const body = await r.json();

    // Requête MongoDB : seulement les publiques, plus récentes d'abord.
    assert.deepEqual(find.mock.calls[0].arguments[0], { isPublic: true });
    assert.deepEqual(count.mock.calls[0].arguments[0], { isPublic: true });
    assert.deepEqual(calls.sort, [{ createdAt: -1 }]);
    assert.deepEqual(calls.skip, [2]);
    assert.deepEqual(calls.limit, [2]);
    assert.deepEqual(calls.select, ["-storedName"]);
    assert.deepEqual(calls.populate, ["ownerId", "name"]);

    // Réponse : format Page<PublicTrack>.
    assert.deepEqual(
      { page: body.page, limit: body.limit, total: body.total, pages: body.pages },
      { page: 2, limit: 2, total: 7, pages: 4 },
    );
    assert.equal(body.items[0].id, TRACK_ID);
    assert.equal(body.items[0].ownerId, OTHER_ID);
    assert.equal(body.items[0].ownerName, "Jimi");
    assert.equal("_id" in body.items[0], false);
    assert.equal(body.items[1].ownerName, "Utilisateur inconnu");
  });

  test("la recherche filtre le titre avec un texte échappé", async () => {
    const { chain } = fakeQuery([]);
    const find = mock.method(Track, "find", () => chain);
    mock.method(Track, "countDocuments", async () => 0);

    const r = await call("/api/tracks/public?q=" + encodeURIComponent("  solo (live) "));
    assert.equal(r.status, 200);
    assert.deepEqual(find.mock.calls[0].arguments[0], {
      isPublic: true,
      title: { $regex: "solo \\(live\\)", $options: "i" },
    });
    assert.deepEqual((await r.json()).items, []);
  });
});

describe("GET /api/tracks (mes pistes)", () => {
  test("une ancienne piste sans le champ isPublic est renvoyée privée", async () => {
    const { chain } = fakeQuery([{ _id: TRACK_ID, ownerId: USER_ID, title: "Vieille" }]);
    const find = mock.method(Track, "find", () => chain);
    mock.method(Track, "countDocuments", async () => 1);

    const body = await (await call("/api/tracks")).json();
    assert.deepEqual(find.mock.calls[0].arguments[0], { ownerId: USER_ID });
    assert.equal(body.items[0].isPublic, false);
  });
});

describe("PATCH /api/tracks/:id/visibility", () => {
  const patch = (id, body) =>
    call(`/api/tracks/${id}/visibility`, { method: "PATCH", body: JSON.stringify(body) });

  test("400 si isPublic n'est pas un booléen", async () => {
    const update = mock.method(Track, "findOneAndUpdate");
    for (const body of [{}, { isPublic: "true" }, { isPublic: 1 }]) {
      assert.equal((await patch(TRACK_ID, body)).status, 400);
    }
    assert.equal(update.mock.callCount(), 0);
  });

  test("404 si l'identifiant n'est pas un ObjectId", async () => {
    const update = mock.method(Track, "findOneAndUpdate");
    assert.equal((await patch("pas-un-id", { isPublic: true })).status, 404);
    assert.equal(update.mock.callCount(), 0);
  });

  test("404 si la piste n'appartient pas à l'utilisateur", async () => {
    mock.method(Track, "findOneAndUpdate", async () => null);
    assert.equal((await patch(TRACK_ID, { isPublic: true })).status, 404);
  });

  test("200 : seul le propriétaire est filtré et la piste revient publique", async () => {
    const doc = new Track({
      _id: TRACK_ID,
      ownerId: USER_ID,
      title: "Blues",
      originalName: "b.mp3",
      storedName: "x.mp3",
      mimeType: "audio/mpeg",
      size: 42,
      isPublic: true,
    });
    const update = mock.method(Track, "findOneAndUpdate", async () => doc);

    const r = await patch(TRACK_ID, { isPublic: true });
    assert.equal(r.status, 200);
    const [filter, change] = update.mock.calls[0].arguments;
    assert.deepEqual(filter, { _id: TRACK_ID, ownerId: USER_ID });
    assert.deepEqual(change, { $set: { isPublic: true } });

    const body = await r.json();
    assert.equal(body.id, TRACK_ID);
    assert.equal(body.isPublic, true);
    assert.equal("storedName" in body, false);
  });
});

describe("PATCH /api/tracks/:id/bpm (Dar Sout)", () => {
  const patch = (id, body) => call(`/api/tracks/${id}/bpm`, { method: "PATCH", body: JSON.stringify(body) });

  test("400 si bpm absent, pas un nombre ou hors de 40 à 220", async () => {
    const update = mock.method(Track, "findOneAndUpdate");
    for (const body of [{}, { bpm: "120" }, { bpm: 39 }, { bpm: 221 }, { bpm: null }]) {
      assert.equal((await patch(TRACK_ID, body)).status, 400);
    }
    assert.equal(update.mock.callCount(), 0);
  });

  test("404 si identifiant invalide ou piste d'un autre utilisateur", async () => {
    const update = mock.method(Track, "findOneAndUpdate", async () => null);
    assert.equal((await patch("pas-un-id", { bpm: 120 })).status, 404);
    assert.equal(update.mock.callCount(), 0);
    assert.equal((await patch(TRACK_ID, { bpm: 120 })).status, 404);
  });

  test("200 : filtre sur le propriétaire, tempo arrondi, renvoyé dans la piste", async () => {
    const doc = new Track({
      _id: TRACK_ID,
      ownerId: USER_ID,
      title: "Blues",
      originalName: "b.mp3",
      storedName: "x.mp3",
      mimeType: "audio/mpeg",
      size: 42,
      bpm: 97,
    });
    const update = mock.method(Track, "findOneAndUpdate", async () => doc);

    const r = await patch(TRACK_ID, { bpm: 96.6 });
    assert.equal(r.status, 200);
    const [filter, change] = update.mock.calls[0].arguments;
    assert.deepEqual(filter, { _id: TRACK_ID, ownerId: USER_ID });
    assert.deepEqual(change, { $set: { bpm: 97 } });
    assert.equal((await r.json()).bpm, 97);
  });

  test("une piste sans tempo renvoie bpm: null", () => {
    const doc = new Track({ ownerId: USER_ID, title: "A", originalName: "a.mp3", storedName: "a", mimeType: "audio/mpeg", size: 1 });
    assert.equal(doc.toPublic().bpm, null);
  });
});

describe("GET /api/tracks/:id/audio", () => {
  test("le filtre autorise le propriétaire, une piste publique OU un ami avec qui elle est partagée", async () => {
    const findOne = mock.method(Track, "findOne", () => ({ select: async () => null }));
    const r = await call(`/api/tracks/${TRACK_ID}/audio`);
    assert.equal(r.status, 404);
    assert.deepEqual(findOne.mock.calls[0].arguments[0], {
      _id: TRACK_ID,
      $or: [{ ownerId: USER_ID }, { isPublic: true }, { sharedWith: USER_ID }],
    });
  });

  test("404 sans requête MongoDB si l'identifiant est invalide", async () => {
    const findOne = mock.method(Track, "findOne");
    assert.equal((await call("/api/tracks/xyz/audio")).status, 404);
    assert.equal(findOne.mock.callCount(), 0);
  });
});

describe("PATCH /api/tracks/:id/title (renommer)", () => {
  const patch = (id, body) => call(`/api/tracks/${id}/title`, { method: "PATCH", body: JSON.stringify(body) });

  test("400 si le titre est absent, vide, pas une chaîne ou trop long", async () => {
    const update = mock.method(Track, "findOneAndUpdate");
    for (const body of [{}, { title: "" }, { title: "   " }, { title: 42 }, { title: "x".repeat(121) }]) {
      assert.equal((await patch(TRACK_ID, body)).status, 400);
    }
    assert.equal(update.mock.callCount(), 0);
  });

  test("404 si l'identifiant est invalide ou si la piste n'est pas à moi", async () => {
    assert.equal((await patch("pas-un-id", { title: "Essaouira" })).status, 404);
    mock.method(Track, "findOneAndUpdate", async () => null);
    assert.equal((await patch(TRACK_ID, { title: "Essaouira" })).status, 404);
  });

  test("200 : titre nettoyé, seul le propriétaire peut renommer", async () => {
    const doc = new Track({
      _id: TRACK_ID, ownerId: USER_ID, title: "Essaouira, au port",
      originalName: "e.mp3", storedName: "x.mp3", mimeType: "audio/mpeg", size: 42,
    });
    const update = mock.method(Track, "findOneAndUpdate", async () => doc);
    const r = await patch(TRACK_ID, { title: "  Essaouira, au port  " });
    assert.equal(r.status, 200);
    const [filter, change] = update.mock.calls[0].arguments;
    assert.deepEqual(filter, { _id: TRACK_ID, ownerId: USER_ID });
    assert.deepEqual(change, { $set: { title: "Essaouira, au port" } });
    assert.equal((await r.json()).title, "Essaouira, au port");
  });
});
