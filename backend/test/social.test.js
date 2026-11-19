/*
 * Mission 9 : amis, partage privé, commentaires horodatés, fil d'activité.
 * MongoDB est remplacé par des faux (mock de node:test) : chaque test vérifie
 * la requête envoyée à Mongoose et la réponse HTTP.
 */
import test, { describe, before, after, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Track } from "../src/models/Track.js";
import { Friendship } from "../src/models/Friendship.js";
import { Comment } from "../src/models/Comment.js";
import { accessFilter, pairFilter, validCommentText, validCommentTime } from "../src/social.js";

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

function call(path, method = "GET", body) {
  return fetch(base + path, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** Fausse requête Mongoose chaînable qui finit par renvoyer `docs`. */
function chain(docs) {
  const q = {};
  for (const name of ["sort", "skip", "limit", "select", "populate"]) q[name] = () => q;
  q.lean = async () => docs;
  q.then = (resolve, reject) => Promise.resolve(docs).then(resolve, reject);
  return q;
}

/** Karim et moi sommes amis. */
function weAreFriends() {
  mock.method(Friendship, "find", () => chain([{ requester: ME, recipient: KARIM, status: "accepted" }]));
}

describe("social — fonctions pures", () => {
  test("accessFilter : propriétaire, publique ou partagée avec moi", () => {
    assert.deepEqual(accessFilter(ME), { $or: [{ ownerId: ME }, { isPublic: true }, { sharedWith: ME }] });
  });
  test("pairFilter : la relation dans les deux sens", () => {
    assert.deepEqual(pairFilter("a", "b"), { $or: [{ requester: "a", recipient: "b" }, { requester: "b", recipient: "a" }] });
  });
  test("validCommentText / validCommentTime", () => {
    assert.equal(validCommentText("  bend faux  "), "bend faux");
    assert.equal(validCommentText("   "), null);
    assert.equal(validCommentText("x".repeat(501)), null);
    assert.equal(validCommentText(42), null);
    assert.equal(validCommentTime(92.5), 92.5);
    assert.equal(validCommentTime(-1), null);
    assert.equal(validCommentTime("92"), null);
  });
});

describe("amis", () => {
  test("recherche : 400 si moins de 2 caractères ; l'email n'est jamais renvoyé", async () => {
    assert.equal((await call("/api/users/search?q=k")).status, 400);
    mock.method(User, "find", () => chain([{ _id: KARIM, name: "Karim", email: "k@x.fr" }]));
    mock.method(Friendship, "find", () => chain([{ _id: id(), requester: KARIM, recipient: ME, status: "pending" }]));
    const items = await (await call("/api/users/search?q=kar")).json();
    assert.equal(items[0].name, "Karim");
    assert.equal(items[0].status, "incoming");
    assert.equal("email" in items[0], false);
  });

  test("inviter : soi-même 400, inconnu 404", async () => {
    assert.equal((await call("/api/friends/requests", "POST", { userId: ME })).status, 400);
    mock.method(User, "exists", async () => null);
    assert.equal((await call("/api/friends/requests", "POST", { userId: KARIM })).status, 404);
  });

  test("inviter : déjà amis 409, déjà invité 409", async () => {
    mock.method(User, "exists", async () => ({ _id: KARIM }));
    const findOne = mock.method(Friendship, "findOne", async () => ({ status: "accepted", requester: KARIM }));
    assert.equal((await call("/api/friends/requests", "POST", { userId: KARIM })).status, 409);
    assert.deepEqual(findOne.mock.calls[0].arguments[0], pairFilter(ME, KARIM));
    findOne.mock.mockImplementation(async () => ({ status: "pending", requester: ME }));
    assert.equal((await call("/api/friends/requests", "POST", { userId: KARIM })).status, 409);
  });

  test("inviter quelqu'un qui m'a déjà invité = accepter (200)", async () => {
    mock.method(User, "exists", async () => ({ _id: KARIM }));
    const link = { _id: id(), status: "pending", requester: KARIM, save: mock.fn(async () => undefined) };
    mock.method(Friendship, "findOne", async () => link);
    const r = await call("/api/friends/requests", "POST", { userId: KARIM });
    assert.equal(r.status, 200);
    assert.equal(link.status, "accepted");
    assert.equal(link.save.mock.callCount(), 1);
  });

  test("nouvelle invitation : 201, demande « pending » de moi vers lui", async () => {
    mock.method(User, "exists", async () => ({ _id: KARIM }));
    mock.method(Friendship, "findOne", async () => null);
    const create = mock.method(Friendship, "create", async (data) => ({ _id: id(), ...data }));
    const r = await call("/api/friends/requests", "POST", { userId: KARIM });
    assert.equal(r.status, 201);
    assert.deepEqual(create.mock.calls[0].arguments[0], { requester: ME, recipient: KARIM });
  });

  test("accepter : seulement une demande reçue (404 sinon)", async () => {
    const update = mock.method(Friendship, "findOneAndUpdate", async () => null);
    const linkId = id();
    assert.equal((await call(`/api/friends/requests/${linkId}/accept`, "POST")).status, 404);
    assert.deepEqual(update.mock.calls[0].arguments[0], { _id: linkId, recipient: ME, status: "pending" });
    update.mock.mockImplementation(async () => ({ id: linkId }));
    assert.equal((await call(`/api/friends/requests/${linkId}/accept`, "POST")).status, 200);
  });

  test("retirer un ami arrête les partages dans les deux sens", async () => {
    mock.method(Friendship, "findOneAndDelete", async () => ({ status: "accepted" }));
    const pulls = mock.method(Track, "updateMany", async () => ({}));
    assert.equal((await call(`/api/friends/${KARIM}`, "DELETE")).status, 204);
    assert.deepEqual(
      pulls.mock.calls.map((c) => c.arguments),
      [
        [{ ownerId: ME, sharedWith: KARIM }, { $pull: { sharedWith: KARIM } }],
        [{ ownerId: KARIM, sharedWith: ME }, { $pull: { sharedWith: ME } }],
      ],
    );
  });

  test("refuser une demande : 204 sans toucher aux pistes ; rien à supprimer : 404", async () => {
    const del = mock.method(Friendship, "findOneAndDelete", async () => ({ status: "pending" }));
    const pulls = mock.method(Track, "updateMany", async () => ({}));
    assert.equal((await call(`/api/friends/${KARIM}`, "DELETE")).status, 204);
    assert.equal(pulls.mock.callCount(), 0);
    del.mock.mockImplementation(async () => null);
    assert.equal((await call(`/api/friends/${KARIM}`, "DELETE")).status, 404);
  });
});

describe("partage privé", () => {
  test("liste invalide : 400", async () => {
    for (const body of [{}, { userIds: "x" }, { userIds: ["pas-un-id"] }]) {
      assert.equal((await call(`/api/tracks/${TRACK}/shares`, "PUT", body)).status, 400);
    }
  });

  test("partager avec quelqu'un qui n'est pas un ami : 400", async () => {
    weAreFriends();
    const update = mock.method(Track, "findOneAndUpdate");
    assert.equal((await call(`/api/tracks/${TRACK}/shares`, "PUT", { userIds: [id()] })).status, 400);
    assert.equal(update.mock.callCount(), 0);
  });

  test("partager avec un ami (doublons retirés) ; liste vide = arrêter le partage", async () => {
    weAreFriends();
    const update = mock.method(Track, "findOneAndUpdate", async (_f, change) =>
      new Track({ _id: TRACK, ownerId: ME, title: "t", originalName: "t", storedName: "s", mimeType: "audio/mpeg", size: 1, sharedWith: change.$set.sharedWith }),
    );
    const r = await call(`/api/tracks/${TRACK}/shares`, "PUT", { userIds: [KARIM, KARIM] });
    assert.equal(r.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[0], { _id: TRACK, ownerId: ME });
    assert.deepEqual(update.mock.calls[0].arguments[1], { $set: { sharedWith: [KARIM] } });
    assert.deepEqual((await r.json()).sharedWith, [KARIM]);

    const stop = await call(`/api/tracks/${TRACK}/shares`, "PUT", { userIds: [] });
    assert.deepEqual((await stop.json()).sharedWith, []);
  });

  test("« Partagées avec moi » : filtre sharedWith et ne montre pas les autres destinataires", async () => {
    const find = mock.method(Track, "find", () => chain([{ _id: TRACK, title: "Blues", ownerId: { _id: KARIM, name: "Karim" }, sharedWith: [ME, id()] }]));
    mock.method(Track, "countDocuments", async () => 1);
    const body = await (await call("/api/tracks/shared")).json();
    assert.deepEqual(find.mock.calls[0].arguments[0], { sharedWith: ME });
    assert.equal(body.items[0].ownerName, "Karim");
    assert.equal("sharedWith" in body.items[0], false);
  });
});

describe("commentaires horodatés", () => {
  test("texte vide ou position invalide : 400", async () => {
    for (const body of [{ time: 10, text: "  " }, { time: -2, text: "ok" }, { text: "ok" }]) {
      assert.equal((await call(`/api/tracks/${TRACK}/comments`, "POST", body)).status, 400);
    }
  });

  test("piste inaccessible : 404 (lecture et ajout)", async () => {
    const exists = mock.method(Track, "exists", async () => null);
    assert.equal((await call(`/api/tracks/${TRACK}/comments`)).status, 404);
    assert.equal((await call(`/api/tracks/${TRACK}/comments`, "POST", { time: 92, text: "Bend faux" })).status, 404);
    assert.deepEqual(exists.mock.calls[0].arguments[0], { _id: TRACK, ...accessFilter(ME) });
  });

  test("ajout : 201 avec l'auteur et la position", async () => {
    mock.method(Track, "exists", async () => ({ _id: TRACK }));
    const create = mock.method(Comment, "create", async (data) => new Comment({ _id: id(), ...data }));
    mock.method(User, "findById", () => chain({ _id: ME, name: "Youssef" }));
    const r = await call(`/api/tracks/${TRACK}/comments`, "POST", { time: 92.4, text: "  à 1:32 ton bend est faux " });
    assert.equal(r.status, 201);
    assert.deepEqual(create.mock.calls[0].arguments[0], { trackId: TRACK, authorId: ME, time: 92.4, text: "à 1:32 ton bend est faux" });
    const body = await r.json();
    assert.equal(body.authorName, "Youssef");
    assert.equal(body.time, 92.4);
  });

  test("lecture : triés par position dans la piste", async () => {
    mock.method(Track, "exists", async () => ({ _id: TRACK }));
    let sort;
    const q = chain([{ _id: id(), trackId: TRACK, time: 12, text: "Intro", authorId: { _id: KARIM, name: "Karim" } }]);
    q.sort = (s) => ((sort = s), q);
    mock.method(Comment, "find", () => q);
    const items = await (await call(`/api/tracks/${TRACK}/comments`)).json();
    assert.deepEqual(sort, { time: 1, createdAt: 1 });
    assert.equal(items[0].authorName, "Karim");
  });

  test("suppression : refusée à quelqu'un qui n'est ni l'auteur ni le propriétaire", async () => {
    mock.method(Comment, "findById", async () => ({ authorId: KARIM, trackId: TRACK, deleteOne: mock.fn() }));
    mock.method(Track, "exists", async () => null);
    assert.equal((await call(`/api/comments/${id()}`, "DELETE")).status, 404);
  });

  test("suppression : l'auteur peut supprimer son commentaire", async () => {
    const comment = { authorId: ME, trackId: TRACK, deleteOne: mock.fn(async () => undefined) };
    mock.method(Comment, "findById", async () => comment);
    assert.equal((await call(`/api/comments/${id()}`, "DELETE")).status, 204);
    assert.equal(comment.deleteOne.mock.callCount(), 1);
  });
});

describe("fil d'activité", () => {
  test("sans amis : liste vide", async () => {
    mock.method(Friendship, "find", () => chain([]));
    assert.deepEqual(await (await call("/api/feed")).json(), []);
  });

  test("pistes visibles des amis + leurs commentaires sur mes pistes, du plus récent au plus ancien", async () => {
    weAreFriends();
    mock.method(Track, "find", (filter) =>
      filter.ownerId === ME
        ? { distinct: async () => [TRACK] }
        : chain([
            { _id: id(), title: "Prise — Blues", basedOn: TRACK, isPublic: false, ownerId: { _id: KARIM, name: "Karim" }, createdAt: "2026-11-18T10:00:00Z" },
            { _id: id(), title: "Gnaoua", isPublic: true, ownerId: { _id: KARIM, name: "Karim" }, createdAt: "2026-11-17T10:00:00Z" },
          ]),
    );
    mock.method(Comment, "find", () =>
      chain([{ _id: id(), time: 92, text: "Joli", authorId: { _id: KARIM, name: "Karim" }, trackId: { _id: TRACK, title: "Blues" }, createdAt: "2026-11-19T10:00:00Z" }]),
    );
    const items = await (await call("/api/feed")).json();
    assert.deepEqual(items.map((i) => i.type), ["comment", "take", "track"]);
    assert.equal(items[0].comment.time, 92);
    assert.equal(items[1].user.name, "Karim");
  });
});
