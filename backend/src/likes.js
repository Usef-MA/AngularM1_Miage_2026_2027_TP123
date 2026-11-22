/*
 * Dar Sout — « J'aime » enregistrés dans le compte. Le bouton étoile du
 * lecteur et de l'écran En lecture les appelle ; la Bibliothèque affiche les
 * pistes aimées. Une piste qu'on ne peut plus lire (partage arrêté, piste
 * redevenue privée) disparaît de la liste sans erreur.
 */
import mongoose from "mongoose";
import { Like } from "./models/Like.js";
import { Track } from "./models/Track.js";
import { accessFilter } from "./social.js";
import { pageResult, parsePagination } from "./lib/track-queries.js";

/** Nombre maximal de « J'aime » relus d'un coup (largement assez pour ce TP). */
export const MAX_LIKES = 500;

/**
 * Remet les pistes dans l'ordre des « J'aime » (plus récent d'abord) et ne
 * garde que celles encore accessibles. Fonction pure, testée sans MongoDB.
 */
export function orderLikedTracks(likes, tracks) {
  const byId = new Map(tracks.map((track) => [String(track._id ?? track.id), track]));
  const out = [];
  for (const like of likes) {
    const track = byId.get(String(like.trackId));
    if (track) out.push({ track, likedAt: like.createdAt });
  }
  return out;
}

const likedOut = ({ track, likedAt }, me) => ({
  id: String(track._id),
  ownerId: String(track.ownerId?._id ?? track.ownerId ?? ""),
  ownerName: track.ownerId?.name ?? "Utilisateur inconnu",
  title: track.title,
  originalName: track.originalName,
  mimeType: track.mimeType,
  size: track.size,
  isPublic: track.isPublic === true,
  basedOn: track.basedOn ? String(track.basedOn) : null,
  bpm: typeof track.bpm === "number" ? track.bpm : null,
  createdAt: track.createdAt,
  likedAt,
  // Les destinataires d'un partage ne regardent que le propriétaire.
  ...(String(track.ownerId?._id ?? track.ownerId) === String(me) ? { sharedWith: (track.sharedWith ?? []).map(String) } : {}),
});

export function registerLikeRoutes(app, auth) {
  /** Identifiants des pistes aimées : pour remplir les étoiles partout dans l'app. */
  app.get("/api/likes/ids", auth, async (req, res, next) => {
    try {
      const likes = await Like.find({ userId: req.auth.sub }).sort({ createdAt: -1 }).limit(MAX_LIKES).select("trackId").lean();
      res.json(likes.map((like) => String(like.trackId)));
    } catch (error) {
      console.error("[likes] Erreur de lecture des identifiants", error);
      next(error);
    }
  });

  /** Pistes aimées encore accessibles, les plus récemment aimées d'abord. */
  app.get("/api/likes", auth, async (req, res, next) => {
    try {
      const { page, limit } = parsePagination(req.query);
      const likes = await Like.find({ userId: req.auth.sub }).sort({ createdAt: -1 }).limit(MAX_LIKES).lean();
      const tracks = await Track.find({ _id: { $in: likes.map((like) => like.trackId) }, ...accessFilter(req.auth.sub) })
        .select("-storedName")
        .populate("ownerId", "name")
        .lean();
      const ordered = orderLikedTracks(likes, tracks);
      const items = ordered.slice((page - 1) * limit, page * limit).map((item) => likedOut(item, req.auth.sub));
      console.log(`[likes] ${ordered.length} piste(s) aimée(s) accessibles pour ${req.auth.sub}`);
      res.json(pageResult(items, page, limit, ordered.length));
    } catch (error) {
      console.error("[likes] Erreur de lecture des pistes aimées", error);
      next(error);
    }
  });

  /** Aimer une piste accessible. Aimer deux fois ne change rien (idempotent). */
  app.put("/api/tracks/:id/like", auth, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Piste inconnue" });
      const visible = await Track.exists({ _id: req.params.id, ...accessFilter(req.auth.sub) });
      if (!visible) {
        console.warn(`[likes] Piste inaccessible : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }
      await Like.updateOne(
        { userId: req.auth.sub, trackId: req.params.id },
        { $setOnInsert: { userId: req.auth.sub, trackId: req.params.id } },
        { upsert: true },
      );
      console.log(`[likes] ${req.auth.sub} aime ${req.params.id}`);
      res.json({ trackId: req.params.id, liked: true });
    } catch (error) {
      console.error("[likes] Erreur d'enregistrement", error);
      next(error);
    }
  });

  /** Ne plus aimer. Retirer un « J'aime » absent répond aussi 204 (idempotent). */
  app.delete("/api/tracks/:id/like", auth, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Piste inconnue" });
      await Like.deleteOne({ userId: req.auth.sub, trackId: req.params.id });
      console.log(`[likes] ${req.auth.sub} n'aime plus ${req.params.id}`);
      res.status(204).end();
    } catch (error) {
      console.error("[likes] Erreur de suppression", error);
      next(error);
    }
  });
}
