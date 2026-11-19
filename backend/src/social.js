/*
 * Mission 9 — routes « sociales » : amis, partage privé, commentaires
 * horodatés et fil d'activité. Elles sont dans un fichier séparé pour garder
 * app.js lisible ; createApp() les enregistre avec le même middleware auth.
 */
import mongoose from "mongoose";
import { User } from "./models/User.js";
import { Track } from "./models/Track.js";
import { Friendship } from "./models/Friendship.js";
import { Comment } from "./models/Comment.js";
import { escapeRegex, pageResult, parsePagination } from "./lib/track-queries.js";

/** Une piste est accessible à son propriétaire, à tous si elle est publique, et aux amis avec qui elle est partagée. */
export function accessFilter(userId) {
  return { $or: [{ ownerId: userId }, { isPublic: true }, { sharedWith: userId }] };
}

/** La relation entre deux utilisateurs, dans un sens ou dans l'autre. */
export function pairFilter(a, b) {
  return { $or: [{ requester: a, recipient: b }, { requester: b, recipient: a }] };
}

/** Identifiants des amis (relations acceptées) d'un utilisateur. */
export async function friendIds(userId) {
  const links = await Friendship.find({
    status: "accepted",
    $or: [{ requester: userId }, { recipient: userId }],
  }).lean();
  return links.map((link) => String(String(link.requester) === String(userId) ? link.recipient : link.requester));
}

/** Valide un texte de commentaire : 1 à 500 caractères après suppression des espaces. */
export function validCommentText(text) {
  if (typeof text !== "string") return null;
  const clean = text.trim();
  return clean.length >= 1 && clean.length <= 500 ? clean : null;
}

/** Valide une position dans la piste, en secondes. */
export function validCommentTime(time) {
  return typeof time === "number" && Number.isFinite(time) && time >= 0 && time <= 86400 ? time : null;
}

const commentOut = (comment) => ({
  id: String(comment._id),
  trackId: String(comment.trackId),
  time: comment.time,
  text: comment.text,
  authorId: String(comment.authorId?._id ?? comment.authorId),
  authorName: comment.authorId?.name ?? "Utilisateur inconnu",
  createdAt: comment.createdAt,
});

export function registerSocialRoutes(app, auth) {
  // ---------------------------------------------------------------- Amis

  /** Recherche d'utilisateurs par nom (2 à 50 caractères), avec l'état de la relation. */
  app.get("/api/users/search", auth, async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2 || q.length > 50) {
        console.warn("[friends] Recherche d'utilisateurs refusée : longueur invalide");
        return res.status(400).json({ message: "Recherche de 2 à 50 caractères" });
      }
      const users = await User.find({ _id: { $ne: req.auth.sub }, name: { $regex: escapeRegex(q), $options: "i" } })
        .limit(10)
        .lean();
      const links = await Friendship.find({
        $or: [
          { requester: req.auth.sub, recipient: { $in: users.map((u) => u._id) } },
          { recipient: req.auth.sub, requester: { $in: users.map((u) => u._id) } },
        ],
      }).lean();

      const items = users.map((user) => {
        const link = links.find((l) => String(l.requester) === String(user._id) || String(l.recipient) === String(user._id));
        let status = "none";
        if (link?.status === "accepted") status = "friend";
        else if (link) status = String(link.requester) === String(req.auth.sub) ? "outgoing" : "incoming";
        // L'email n'est pas exposé : seul le nom sert à se reconnaître.
        return { id: String(user._id), name: user.name, status, requestId: link ? String(link._id) : null };
      });
      console.log(`[friends] ${items.length} utilisateur(s) trouvé(s)`);
      res.json(items);
    } catch (error) {
      console.error("[friends] Erreur de recherche d'utilisateurs", error);
      next(error);
    }
  });

  /** Mes amis, les demandes reçues et les demandes envoyées. */
  app.get("/api/friends", auth, async (req, res, next) => {
    try {
      const me = String(req.auth.sub);
      const links = await Friendship.find({ $or: [{ requester: me }, { recipient: me }] })
        .populate("requester", "name")
        .populate("recipient", "name")
        .sort({ updatedAt: -1 })
        .lean();
      const other = (link) => (String(link.requester?._id) === me ? link.recipient : link.requester);
      const person = (link) => ({ requestId: String(link._id), id: String(other(link)?._id), name: other(link)?.name ?? "Utilisateur inconnu" });

      res.json({
        friends: links.filter((l) => l.status === "accepted").map((l) => ({ ...person(l), since: l.updatedAt })),
        incoming: links.filter((l) => l.status === "pending" && String(l.recipient?._id) === me).map(person),
        outgoing: links.filter((l) => l.status === "pending" && String(l.requester?._id) === me).map(person),
      });
    } catch (error) {
      console.error("[friends] Erreur de lecture des amis", error);
      next(error);
    }
  });

  /**
   * Inviter un utilisateur. Si lui m'avait déjà invité, l'invitation croisée
   * vaut acceptation (200). Sinon une demande « pending » est créée (201).
   */
  app.post("/api/friends/requests", auth, async (req, res, next) => {
    try {
      const me = String(req.auth.sub);
      const userId = req.body?.userId;
      if (!mongoose.isValidObjectId(userId) || String(userId) === me) {
        console.warn("[friends] Invitation refusée : utilisateur invalide");
        return res.status(400).json({ message: "Utilisateur invalide" });
      }
      if (!(await User.exists({ _id: userId }))) {
        console.warn(`[friends] Invitation : utilisateur inconnu ${userId}`);
        return res.status(404).json({ message: "Utilisateur inconnu" });
      }

      const existing = await Friendship.findOne(pairFilter(me, userId));
      if (existing?.status === "accepted") return res.status(409).json({ message: "Vous êtes déjà amis" });
      if (existing && String(existing.requester) === me) return res.status(409).json({ message: "Invitation déjà envoyée" });
      if (existing) {
        existing.status = "accepted";
        await existing.save();
        console.log(`[friends] Invitation croisée : ${me} et ${userId} sont amis`);
        return res.json({ id: String(existing._id), status: "accepted" });
      }

      const link = await Friendship.create({ requester: me, recipient: userId });
      console.log(`[friends] Invitation envoyée de ${me} à ${userId}`);
      res.status(201).json({ id: String(link._id), status: "pending" });
    } catch (error) {
      console.error("[friends] Erreur d'invitation", error);
      next(error);
    }
  });

  /** Accepter une demande reçue. */
  app.post("/api/friends/requests/:id/accept", auth, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Invitation inconnue" });
      const link = await Friendship.findOneAndUpdate(
        { _id: req.params.id, recipient: req.auth.sub, status: "pending" },
        { $set: { status: "accepted" } },
        { new: true },
      );
      if (!link) {
        console.warn(`[friends] Acceptation impossible : ${req.params.id}`);
        return res.status(404).json({ message: "Invitation inconnue" });
      }
      console.log(`[friends] Invitation ${link.id} acceptée`);
      res.json({ id: link.id, status: "accepted" });
    } catch (error) {
      console.error("[friends] Erreur d'acceptation", error);
      next(error);
    }
  });

  /**
   * Retirer un ami, refuser une demande reçue ou annuler une demande envoyée.
   * Si c'était un ami, les partages dans les deux sens sont arrêtés.
   */
  app.delete("/api/friends/:userId", auth, async (req, res, next) => {
    try {
      const me = String(req.auth.sub);
      const other = req.params.userId;
      if (!mongoose.isValidObjectId(other)) return res.status(404).json({ message: "Relation inconnue" });
      const link = await Friendship.findOneAndDelete(pairFilter(me, other));
      if (!link) {
        console.warn(`[friends] Rien à supprimer entre ${me} et ${other}`);
        return res.status(404).json({ message: "Relation inconnue" });
      }
      if (link.status === "accepted") {
        await Promise.all([
          Track.updateMany({ ownerId: me, sharedWith: other }, { $pull: { sharedWith: other } }),
          Track.updateMany({ ownerId: other, sharedWith: me }, { $pull: { sharedWith: me } }),
        ]);
        console.log(`[friends] Amitié retirée et partages arrêtés entre ${me} et ${other}`);
      }
      res.status(204).end();
    } catch (error) {
      console.error("[friends] Erreur de suppression", error);
      next(error);
    }
  });

  // ---------------------------------------------------------------- Partage

  /** Pistes que mes amis ont partagées avec moi. */
  app.get("/api/tracks/shared", auth, async (req, res, next) => {
    try {
      const { page, limit } = parsePagination(req.query);
      const filter = { sharedWith: req.auth.sub };
      const [items, total] = await Promise.all([
        Track.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select("-storedName").populate("ownerId", "name").lean(),
        Track.countDocuments(filter),
      ]);
      const out = items.map((track) => ({
        ...track,
        id: String(track._id),
        _id: undefined,
        ownerId: String(track.ownerId?._id ?? ""),
        ownerName: track.ownerId?.name ?? "Utilisateur inconnu",
        isPublic: track.isPublic === true,
        basedOn: track.basedOn ? String(track.basedOn) : null,
        // La liste des autres destinataires ne me regarde pas.
        sharedWith: undefined,
      }));
      res.json(pageResult(out, page, limit, total));
    } catch (error) {
      console.error("[share] Erreur de lecture des pistes partagées", error);
      next(error);
    }
  });

  /**
   * Choisir les amis avec qui une piste est partagée. La liste remplace
   * l'ancienne : retirer un ami de la liste arrête le partage avec lui.
   */
  app.put("/api/tracks/:id/shares", auth, async (req, res, next) => {
    try {
      const raw = req.body?.userIds;
      if (!Array.isArray(raw) || raw.length > 50 || !raw.every((id) => mongoose.isValidObjectId(id))) {
        console.warn(`[share] Liste de partage invalide pour ${req.params.id}`);
        return res.status(400).json({ message: "userIds doit être une liste d'identifiants (50 au maximum)" });
      }
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Piste inconnue" });
      const userIds = [...new Set(raw.map(String))];
      const friends = new Set(await friendIds(req.auth.sub));
      if (!userIds.every((id) => friends.has(id))) {
        console.warn(`[share] Partage refusé : destinataire qui n'est pas un ami`);
        return res.status(400).json({ message: "On ne peut partager qu'avec ses amis" });
      }
      const track = await Track.findOneAndUpdate(
        { _id: req.params.id, ownerId: req.auth.sub },
        { $set: { sharedWith: userIds } },
        { new: true, runValidators: true },
      );
      if (!track) return res.status(404).json({ message: "Piste inconnue" });
      console.log(`[share] Piste ${track.id} partagée avec ${userIds.length} ami(s)`);
      res.json(track.toPublic());
    } catch (error) {
      console.error("[share] Erreur de partage", error);
      next(error);
    }
  });

  // ---------------------------------------------------------------- Commentaires

  /** Commentaires d'une piste accessible, dans l'ordre de la piste. */
  app.get("/api/tracks/:id/comments", auth, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Piste inconnue" });
      if (!(await Track.exists({ _id: req.params.id, ...accessFilter(req.auth.sub) }))) {
        return res.status(404).json({ message: "Piste inconnue" });
      }
      const comments = await Comment.find({ trackId: req.params.id }).sort({ time: 1, createdAt: 1 }).populate("authorId", "name").lean();
      res.json(comments.map(commentOut));
    } catch (error) {
      console.error("[comments] Erreur de lecture", error);
      next(error);
    }
  });

  /** Ajouter un commentaire à un moment de la piste : { time, text }. */
  app.post("/api/tracks/:id/comments", auth, async (req, res, next) => {
    try {
      const text = validCommentText(req.body?.text);
      const time = validCommentTime(req.body?.time);
      if (text === null || time === null) {
        console.warn("[comments] Commentaire invalide");
        return res.status(400).json({ message: "Texte de 1 à 500 caractères et position en secondes requis" });
      }
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Piste inconnue" });
      if (!(await Track.exists({ _id: req.params.id, ...accessFilter(req.auth.sub) }))) {
        return res.status(404).json({ message: "Piste inconnue" });
      }
      const comment = await Comment.create({ trackId: req.params.id, authorId: req.auth.sub, time, text });
      const author = await User.findById(req.auth.sub).lean();
      console.log(`[comments] Commentaire ${comment.id} ajouté à ${req.params.id}`);
      res.status(201).json(commentOut({ ...comment.toObject(), authorId: { _id: req.auth.sub, name: author?.name } }));
    } catch (error) {
      console.error("[comments] Erreur d'ajout", error);
      next(error);
    }
  });

  /** Supprimer un commentaire : son auteur ou le propriétaire de la piste. */
  app.delete("/api/comments/:id", auth, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Commentaire inconnu" });
      const comment = await Comment.findById(req.params.id);
      const me = String(req.auth.sub);
      const allowed =
        comment &&
        (String(comment.authorId) === me || (await Track.exists({ _id: comment.trackId, ownerId: me })));
      if (!allowed) {
        console.warn(`[comments] Suppression refusée : ${req.params.id}`);
        return res.status(404).json({ message: "Commentaire inconnu" });
      }
      await comment.deleteOne();
      console.log(`[comments] Commentaire ${req.params.id} supprimé`);
      res.status(204).end();
    } catch (error) {
      console.error("[comments] Erreur de suppression", error);
      next(error);
    }
  });

  // ---------------------------------------------------------------- Activité

  /**
   * Fil d'activité de mes amis, le plus récent d'abord :
   * - leurs nouvelles pistes que je peux voir (publiques ou partagées avec moi),
   *   « prise » si elle a été enregistrée par-dessus une autre piste ;
   * - leurs commentaires sur mes pistes.
   */
  app.get("/api/feed", auth, async (req, res, next) => {
    try {
      const me = String(req.auth.sub);
      const limit = Math.min(50, Math.max(1, Math.floor(Number(req.query.limit)) || 20));
      const friends = await friendIds(me);
      if (!friends.length) return res.json([]);

      const myTrackIds = await Track.find({ ownerId: me }).distinct("_id");
      const [tracks, comments] = await Promise.all([
        Track.find({ ownerId: { $in: friends }, $or: [{ isPublic: true }, { sharedWith: me }] })
          .sort({ createdAt: -1 })
          .limit(limit)
          .select("-storedName")
          .populate("ownerId", "name")
          .lean(),
        Comment.find({ authorId: { $in: friends }, trackId: { $in: myTrackIds } })
          .sort({ createdAt: -1 })
          .limit(limit)
          .populate("authorId", "name")
          .populate("trackId", "title")
          .lean(),
      ]);

      const items = [
        ...tracks.map((track) => ({
          type: track.basedOn ? "take" : track.isPublic ? "track" : "share",
          at: track.createdAt,
          user: { id: String(track.ownerId?._id), name: track.ownerId?.name ?? "Utilisateur inconnu" },
          track: {
            id: String(track._id),
            title: track.title,
            ownerId: String(track.ownerId?._id),
            ownerName: track.ownerId?.name ?? "Utilisateur inconnu",
            isPublic: track.isPublic === true,
            mimeType: track.mimeType,
            size: track.size,
            originalName: track.originalName,
            createdAt: track.createdAt,
          },
        })),
        ...comments.map((comment) => ({
          type: "comment",
          at: comment.createdAt,
          user: { id: String(comment.authorId?._id), name: comment.authorId?.name ?? "Utilisateur inconnu" },
          track: { id: String(comment.trackId?._id), title: comment.trackId?.title ?? "" },
          comment: { id: String(comment._id), time: comment.time, text: comment.text },
        })),
      ]
        .sort((a, b) => new Date(b.at) - new Date(a.at))
        .slice(0, limit);

      console.log(`[feed] ${items.length} activité(s) pour ${me}`);
      res.json(items);
    } catch (error) {
      console.error("[feed] Erreur du fil d'activité", error);
      next(error);
    }
  });
}
