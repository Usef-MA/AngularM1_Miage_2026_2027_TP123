import express from "express";
import cors from "cors";
import multer from "multer";
import jwt from "jsonwebtoken";
import fs from "node:fs";
import fsPromises from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { User } from "./models/User.js";
import { Track } from "./models/Track.js";
import { accessFilter, registerSocialRoutes } from "./social.js";
import { registerLikeRoutes } from "./likes.js";
import { Like } from "./models/Like.js";
import {
  parsePagination,
  normalizeSearch,
  buildPublicFilter,
  pageResult,
} from "./lib/track-queries.js";

// Les fichiers audio restent sur le disque du serveur dans ce TP.
// MongoDB ne conserve que leurs métadonnées : titre, nom, taille, etc.
const UPLOADS = path.resolve("data/uploads");

try {
  // mkdirSync est utilisé au démarrage : l'application doit disposer de ce
  // dossier avant de pouvoir accepter le premier upload.
  fs.mkdirSync(UPLOADS, { recursive: true });
  console.log(`[startup] Dossier des uploads prêt : ${UPLOADS}`);
} catch (error) {
  console.error("[startup] Impossible de créer le dossier des uploads", error);
  throw error;
}

// Ce secret reste côté serveur. Il ne doit jamais être copié dans Angular.
const SECRET = process.env.JWT_SECRET || "tp1-development-secret";

// La taille maximale d'un fichier audio est de 25 Mo. Les fichiers plus gros
// sont refusés par Multer avant d'être écrits sur le disque.
const MAX_FILE_SIZE = 25 * 1024 * 1024;

// Les types MIME autorisés correspondent aux formats demandés dans le sujet.
const allowed = new Set([
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
  // Mission 7 : Chrome enregistre les prises du micro en WebM (codec Opus).
  "audio/webm",
]);

/**
 * Supprime un fichier reçu par Multer quand la requête est refusée après
 * l'upload (validation, base de données). L'échec est journalisé, jamais ignoré.
 */
async function removeUpload(file) {
  if (!file) return;
  const uploadedPath = path.join(UPLOADS, file.filename);
  try {
    await fsPromises.unlink(uploadedPath);
    console.log(`[tracks] Fichier temporaire supprimé : ${uploadedPath}`);
  } catch (cleanupError) {
    console.error(`[tracks] Impossible de supprimer le fichier temporaire ${uploadedPath}`, cleanupError);
  }
}

/**
 * Crée un jeton JWT contenant uniquement l'identité nécessaire à l'API.
 * Le mot de passe n'est jamais placé dans le token. `sub` signifie subject
 * et contient l'identifiant MongoDB de l'utilisateur.
 */
function token(user) {
  console.log(`[auth] Création d'un token pour l'utilisateur ${user.id}`);
  return jwt.sign({ sub: user.id, email: user.email }, SECRET, {
    expiresIn: "2h",
  });
}

/** Middleware Express qui protège les routes privées. */
function auth(req, res, next) {
  const raw = req.headers.authorization;

  // Le token est transmis dans l'en-tête Authorization sous la forme
    // "Authorization: Bearer <token>". Le préfixe "Bearer " est obligatoire pour que
    // le middleware sache qu'il s'agit d'un JWT et non d'un autre type de jeton.
  if (!raw?.startsWith("Bearer ")) {
    console.warn(`[auth] Authorization absente pour ${req.method} ${req.path}`);
    return res.status(401).json({ message: "Authentification requise" });
  }

  try {
    // jwt.verify vérifie la signature et la date d'expiration du token.
    // On ne logue jamais sa valeur, car un JWT permettrait une usurpation.
    req.auth = jwt.verify(raw.slice(7), SECRET);
    console.log(`[auth] Token accepté pour ${req.auth.sub}`);
    next();
  } catch (error) {
    console.error("[auth] Token invalide ou expiré", error);
    return res.status(401).json({ message: "Jeton invalide ou expiré" });
  }
}

/*
 * Multer transforme une requête HTTP multipart/form-data en données exploitables
 * par Express et traite les fichiers envoyés par un formulaire HTML.
 * Documentation officielle : https://github.com/expressjs/multer
 *
 * diskStorage indique que Multer écrit directement le fichier sur disque.
 * Chaque callback doit appeler cb(error, value) : null signifie qu'il n'y a
 * pas d'erreur. Le nom aléatoire évite les collisions entre utilisateurs.
 */
const storage = multer.diskStorage({
  destination: (_request, _file, callback) => {
    console.debug(`[multer] Destination sélectionnée : ${UPLOADS}`);
    callback(null, UPLOADS);
  },
  filename: (_request, file, callback) => {
    const filename =
      crypto.randomUUID() + path.extname(file.originalname).toLowerCase();
    console.log(`[multer] Nom de stockage généré pour ${file.originalname}`);
    callback(null, filename);
  },
});

/*
 * limits.fileSize protège le serveur contre les fichiers trop volumineux.
 * fileFilter est appelé avant l'enregistrement : accepter le fichier appelle
 * callback(null, true), le refuser transmet une vraie Error à Express.
 */
const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_request, file, callback) => {
    // Seuls les types MIME audio demandés dans le sujet sont acceptés.
    // Les paramètres éventuels (« audio/webm;codecs=opus ») sont ignorés.
    if (allowed.has(file.mimetype.split(";")[0].trim())) {
      console.log(`[multer] Type accepté : ${file.mimetype}`);
      return callback(null, true);
    }

    const error = new Error("Format audio non accepté");
    console.error(`[multer] Type refusé : ${file.mimetype}`, error);
    return callback(error);
  },
});

/**
 * Construit l'application Express sans ouvrir de port.
 * Cette séparation permet au serveur réel et aux tests de créer la même
 * application. Le port est ouvert uniquement dans server.js.
 */
/** Bornes du tempo accepté par PATCH /api/tracks/:id/bpm. */
export const MIN_BPM = 40;
export const MAX_BPM = 220;
/** Longueur maximale d'un titre de piste (PATCH /api/tracks/:id/title). */
export const MAX_TITLE = 120;

export function createApp() {
  const app = express();

  // Journaliser la fin de chaque requête permet de suivre méthode, URL,
  // statut et durée sans exposer les corps contenant des mots de passe.
  app.use((req, res, next) => {
    const startedAt = Date.now();
    res.on("finish", () => {
      console.log(
        `[http] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - startedAt} ms)`,
      );
    });
    next();
  });

  // CORS est nécessaire pour que le frontend Angular puisse appeler l'API.
  // C'est-à-dire que le navigateur autorise les requêtes cross-origin depuis localhost:4200.
  // Dans un vrai projet, il est recommandé de limiter les origines autorisées.
  app.use(cors());

  // Express ne gère pas nativement le JSON : ce middleware transforme le corps JSON en objet JavaScript 
  // accessible via req.body.
  // Il est placé avant les routes pour que toutes les requêtes JSON soient traitées.
  app.use(express.json());

  /** Endpoint public utilisé pour vérifier que l'API répond. */
  app.get("/api/health", (_req, res) => {
    console.log("[health] Vérification de l'API");
    res.json({ status: "ok" });
  });

  /** Requête POST pour "insertion" de donnée.
   * Inscrit un utilisateur et renvoie un token avec ses données publiques. 
   * @param {Object} req - La requête HTTP.
   * @param {Object} res - La réponse HTTP.
   * @param {Function} next - La fonction de middleware suivante.
   */
  app.post("/api/auth/register", async (req, res, next) => {
    try {
      const { name, email, password } = req.body || {};
      console.log(`[auth] Tentative d'inscription pour ${email || "email absent"}`);

      if (!name || !email || !password || password.length < 8) {
        console.warn("[auth] Inscription refusée : données invalides ou incomplètes");
        return res.status(400).json({
          message: "Nom, email et mot de passe de 8 caractères requis",
        });
      }

      // Vérifie si l'email est déjà utilisé avant de créer un nouvel utilisateur.
      if (await User.exists({ email: String(email).toLowerCase() })) {
        console.warn(`[auth] Email déjà utilisé : ${email}`);
        return res.status(409).json({ message: "Email déjà utilisé" });
      }

      // Crée l'utilisateur et le stocke dans MongoDB. Le mot de passe est haché
      // par le hook pre('validate') défini dans le schéma Mongoose.
      const user = await User.create({ name, email, password });
      console.log(`[auth] Utilisateur créé : ${user.id}`);
      res.status(201).json({ token: token(user), user: user.toPublic() });
    } catch (error) {
      console.error("[auth] Erreur pendant l'inscription", error);
      next(error);
    }
  });

  /** Vérifie les identifiants et ouvre une session JWT. Les identifiants sont envoyés dans le corps de la 
   * requête par un HTTP POST. */
  app.post("/api/auth/login", async (req, res, next) => {
    try {
        // req.body est déjà un objet JavaScript grâce au middleware express.json() placé plus haut.
        // il contient les champs email et password envoyés par le frontend Angular.
      const email = String(req.body?.email || "").toLowerCase();
      console.log(`[auth] Tentative de connexion pour ${email || "email absent"}`);

      // Sélectionne le mot de passe haché pour vérifier les identifiants.
      // User est un modèle Mongoose qui correspond au schéma défini dans models/User.js.
      // on envoie les requête à MongoDB via cet objet. Le mot de passe haché est stocké dans 
      // passwordHash, mais il n'est pas renvoyé par défaut dans les requêtes pour 
      // des raisons de sécurité.
      const user = await User.findOne({ email }).select("+passwordHash");

      if (!user || !(await user.verifyPassword(req.body?.password || ""))) {
        console.warn(`[auth] Identifiants incorrects pour ${email}`);
        return res.status(401).json({ message: "Identifiants incorrects" });
      }

      console.log(`[auth] Connexion réussie : ${user.id}`);
      res.json({ token: token(user), user: user.toPublic() });
    } catch (error) {
      console.error("[auth] Erreur pendant la connexion", error);
      next(error);
    }
  });

  /** Retourne le profil public de l'utilisateur identifié par le JWT. 
   * Les paramètres sont :
   * @param auth - Le middleware qui vérifie le JWT et ajoute req.auth. 
   * @param {Object} req - La requête HTTP.
   * @param {Object} res - La réponse HTTP.
   * @param {Function} next - La fonction de middleware suivante.
  */
  app.get("/api/users/me", auth, async (req, res, next) => {
    try {
        // req.auth.sub contient l'identifiant MongoDB de l'utilisateur 
        // extrait du JWT par le middleware auth. ici req.auth est un objet ajouté par le middleware 
        // auth à la requête, et sub est la propriété qui contient l'identifiant de l'utilisateur.
      const user = await User.findById(req.auth.sub);
      if (!user) {
        console.warn(`[user] Profil introuvable : ${req.auth.sub}`);
        return res.status(404).json({ message: "Utilisateur inconnu" });
      }

      console.log(`[user] Profil envoyé : ${user.id}`);
      res.json(user.toPublic());
    } catch (error) {
      console.error("[user] Erreur de lecture du profil", error);
      next(error);
    }
  });

  /** Modifie uniquement le nom de l'utilisateur connecté. */
  app.put("/api/users/me", auth, async (req, res, next) => {
    try {
      const user = await User.findByIdAndUpdate(
        req.auth.sub,
        { $set: { name: req.body?.name } },
        { new: true, runValidators: true },
      );

      if (!user) {
        console.warn(`[user] Mise à jour impossible : ${req.auth.sub}`);
        return res.status(404).json({ message: "Utilisateur inconnu" });
      }

      console.log(`[user] Nom mis à jour : ${user.id}`);
      res.json(user.toPublic());
    } catch (error) {
      console.error("[user] Erreur de mise à jour du profil", error);
      next(error);
    }
  });

  /** Retourne une page des pistes appartenant exclusivement à l'utilisateur. */
  app.get("/api/tracks", auth, async (req, res, next) => {
    try {
      const { page, limit } = parsePagination(req.query);
      const filter = { ownerId: req.auth.sub };

      console.log(`[tracks] Lecture page=${page}, limit=${limit}, user=${req.auth.sub}`);

      // La lecture des pistes et le comptage total sont parallélisés pour réduire la latence.
      // on utilise Promise.all pour exécuter les deux opérations en parallèle. 
      // Track.find() récupère les pistes de l'utilisateur avec pagination, 
      // tandis que Track.countDocuments() compte le nombre total de pistes pour cet utilisateur.
      // Promise.all attend que les deux opérations soient terminées avant de continuer et les résultats
        // sont stockés dans les variables items et total.
      const [items, total] = await Promise.all([
        Track.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .select("-storedName")
          .lean(),
        Track.countDocuments(filter),
      ]);

      // items.map(track) crée un nouveau tableau publicItems en transformant chaque piste pour inclure 
      // uniquement les champs nécessaires à l'API.
      // L'identifiant MongoDB (_id) est converti en chaîne de caractères (id) pour être plus lisible 
      // côté frontend.
      // Le champ _id (généré par MongoDB) est supprimé pour éviter de l'exposer dans la réponse JSON.
      const publicItems = items.map((track) => ({
        ...track,
        id: String(track._id),
        _id: undefined,
        // Les pistes créées avant le mini-projet n'ont pas ce champ : privées.
        isPublic: track.isPublic === true,
        basedOn: track.basedOn ? String(track.basedOn) : null,
        sharedWith: (track.sharedWith ?? []).map(String),
      }));

      console.log(`[tracks] ${publicItems.length} piste(s) envoyée(s) sur ${total}`);

      // envoi de la réponse JSON avec les pistes publiques, la page actuelle, la limite par page, 
      // le nombre total de pistes et le nombre total de pages.
      res.json(pageResult(publicItems, page, limit, total));
    } catch (error) {
      console.error("[tracks] Erreur de pagination", error);
      next(error);
    }
  });

  /**
   * Mini-projet — page « Découvrir ».
   * Retourne les pistes publiques de tous les utilisateurs, les plus récentes
   * d'abord. Le paramètre facultatif `q` filtre sur le titre (sans tenir compte
   * des majuscules). Le nom du propriétaire est joint avec populate().
   * Cette route est déclarée avant les routes /api/tracks/:id.
   */
  app.get("/api/tracks/public", auth, async (req, res, next) => {
    try {
      const { page, limit } = parsePagination(req.query);
      const search = normalizeSearch(req.query.q);

      if (search === null) {
        console.warn(`[discover] Recherche trop longue refusée pour ${req.auth.sub}`);
        return res.status(400).json({ message: "Recherche limitée à 100 caractères" });
      }

      const filter = buildPublicFilter(search);
      console.log(
        `[discover] Lecture page=${page}, limit=${limit}, recherche="${search}"`,
      );

      const [items, total] = await Promise.all([
        Track.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .select("-storedName")
          .populate("ownerId", "name")
          .lean(),
        Track.countDocuments(filter),
      ]);

      // Après populate(), ownerId est un objet { _id, name } (ou null si le
      // compte a été supprimé). On renvoie un identifiant simple + le nom.
      const publicItems = items.map((track) => ({
        ...track,
        id: String(track._id),
        _id: undefined,
        ownerId: String(track.ownerId?._id ?? ""),
        ownerName: track.ownerId?.name ?? "Utilisateur inconnu",
        isPublic: true,
        basedOn: track.basedOn ? String(track.basedOn) : null,
        // Avec qui le propriétaire partage aussi sa piste ne regarde que lui.
        sharedWith: undefined,
      }));

      console.log(`[discover] ${publicItems.length} piste(s) publique(s) sur ${total}`);
      res.json(pageResult(publicItems, page, limit, total));
    } catch (error) {
      console.error("[discover] Erreur de lecture des pistes publiques", error);
      next(error);
    }
  });

  /**
   * Mini-projet — rend une piste publique ou privée.
   * Corps attendu : { "isPublic": true | false }. Seul le propriétaire peut
   * modifier sa piste : une piste d'un autre utilisateur répond 404, comme
   * une piste inexistante, pour ne pas révéler son existence.
   */
  app.patch("/api/tracks/:id/visibility", auth, async (req, res, next) => {
    try {
      const isPublic = req.body?.isPublic;

      if (typeof isPublic !== "boolean") {
        console.warn(`[tracks] Visibilité invalide pour ${req.params.id}`);
        return res.status(400).json({ message: "isPublic doit valoir true ou false" });
      }
      if (!mongoose.isValidObjectId(req.params.id)) {
        console.warn(`[tracks] Identifiant invalide : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      const track = await Track.findOneAndUpdate(
        { _id: req.params.id, ownerId: req.auth.sub },
        { $set: { isPublic } },
        { new: true, runValidators: true },
      );

      if (!track) {
        console.warn(`[tracks] Visibilité non modifiable : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      console.log(
        `[tracks] Piste ${track.id} désormais ${isPublic ? "publique" : "privée"}`,
      );
      res.json(track.toPublic());
    } catch (error) {
      console.error("[tracks] Erreur de changement de visibilité", error);
      next(error);
    }
  });

  /**
   * Dar Sout : enregistre le tempo d'une piste, calculé par le navigateur
   * (décodage + autocorrélation). Seul le propriétaire peut le modifier.
   */
  /** Renommer une de mes pistes (le « U » du CRUD des pistes). */
  app.patch("/api/tracks/:id/title", auth, async (req, res, next) => {
    try {
      const value = req.body?.title;
      const title = typeof value === "string" ? value.trim() : "";
      if (!title || title.length > MAX_TITLE) {
        console.warn(`[tracks] Titre invalide pour ${req.params.id}`);
        return res.status(400).json({ message: `Le titre doit faire entre 1 et ${MAX_TITLE} caractères` });
      }
      if (!mongoose.isValidObjectId(req.params.id)) {
        console.warn(`[tracks] Identifiant invalide : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      const track = await Track.findOneAndUpdate(
        { _id: req.params.id, ownerId: req.auth.sub },
        { $set: { title } },
        { new: true, runValidators: true },
      );
      if (!track) {
        console.warn(`[tracks] Titre non modifiable : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      console.log(`[tracks] Piste ${track.id} renommée`);
      res.json(track.toPublic());
    } catch (error) {
      console.error("[tracks] Erreur de renommage", error);
      next(error);
    }
  });

  app.patch("/api/tracks/:id/bpm", auth, async (req, res, next) => {
    try {
      const value = req.body?.bpm;

      if (typeof value !== "number" || !Number.isFinite(value) || value < MIN_BPM || value > MAX_BPM) {
        console.warn(`[tracks] Tempo invalide pour ${req.params.id}`);
        return res.status(400).json({ message: `bpm doit être un nombre entre ${MIN_BPM} et ${MAX_BPM}` });
      }
      if (!mongoose.isValidObjectId(req.params.id)) {
        console.warn(`[tracks] Identifiant invalide : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      const bpm = Math.round(value);
      const track = await Track.findOneAndUpdate(
        { _id: req.params.id, ownerId: req.auth.sub },
        { $set: { bpm } },
        { new: true, runValidators: true },
      );

      if (!track) {
        console.warn(`[tracks] Tempo non modifiable : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      console.log(`[tracks] Piste ${track.id} : tempo ${bpm} BPM`);
      res.json(track.toPublic());
    } catch (error) {
      console.error("[tracks] Erreur d'enregistrement du tempo", error);
      next(error);
    }
  });

  /**
   * Reçoit le champ multipart audio et le champ texte title.
   * upload.single("audio") traite un seul fichier et le place dans req.file,
   * tandis que req.body.title contient le champ texte associé.
   * C'est ici qu'est fait l'upload de fichiers sur le serveur. 
   * Le middleware auth vérifie le JWT avant d'accepter l'upload.
   * Le middleware upload.single("audio") traite le fichier audio envoyé dans le champ "audio" du formulaire
   * ou de l'appel depuis le frontend avec un objet FormData.
   * Si le fichier est accepté, il est stocké sur le disque et ses métadonnées sont enregistrées 
   * dans MongoDB.
   */
  app.post(
    "/api/tracks",
    auth,
    upload.single("audio"),
    async (req, res, next) => {
      try {
        if (!req.file) {
          console.warn(`[tracks] Upload sans fichier par ${req.auth.sub}`);
          return res.status(400).json({ message: "Fichier audio requis" });
        }

        // Mission 7 : lien facultatif vers la piste d'origine d'une prise.
        // Elle doit exister et être accessible (à moi, ou publique).
        const basedOn = req.body.basedOn || null;
        if (basedOn) {
          const accessible =
            mongoose.isValidObjectId(basedOn) &&
            (await Track.exists({ _id: basedOn, ...accessFilter(req.auth.sub) }));
          if (!accessible) {
            console.warn(`[tracks] Piste d'origine refusée : ${basedOn}`);
            await removeUpload(req.file);
            return res.status(400).json({ message: "Piste d'origine inconnue" });
          }
        }

        const track = await Track.create({
          ownerId: req.auth.sub,
          basedOn,
          title: req.body.title || req.file.originalname,
          originalName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype.split(";")[0].trim(),
          size: req.file.size,
        });

        console.log(`[tracks] Upload enregistré : ${track.id}`);
        res.status(201).json(track.toPublic());
      } catch (error) {
        console.error("[tracks] Erreur après l'enregistrement du fichier", error);

        // Si MongoDB échoue après l'écriture sur disque, on tente de nettoyer
        // le fichier orphelin. L'erreur de nettoyage est elle aussi loguée.
        await removeUpload(req.file);
        next(error);
      }
    },
  );

  /**
   * Envoie le contenu binaire d'une piste. Mini-projet : l'audio est accessible
   * à son propriétaire, et à tout utilisateur connecté si la piste est publique.
   */
  app.get("/api/tracks/:id/audio", auth, async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        console.warn(`[tracks] Identifiant invalide : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      // Mission 9 : aussi accessible aux amis avec qui la piste est partagée.
      const track = await Track.findOne({
        _id: req.params.id,
        ...accessFilter(req.auth.sub),
      }).select("+storedName");

      if (!track) {
        console.warn(`[tracks] Audio introuvable ou interdit : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      const audioPath = path.join(UPLOADS, track.storedName);
      res.type(track.mimeType);
      // Ce callback permet de loguer le succès ou l'erreur du transfert.
      res.sendFile(audioPath, (error) => {
        if (error) {
          console.error(`[tracks] Erreur d'envoi audio ${track.id}`, error);
          if (!res.headersSent) next(error);
          return;
        }
        console.log(`[tracks] Audio envoyé : ${track.id}`);
      });
    } catch (error) {
      console.error("[tracks] Erreur de préparation du flux audio", error);
      next(error);
    }
  });

  /** Supprime la métadonnée et le fichier physique correspondant. */
  app.delete("/api/tracks/:id", auth, async (req, res, next) => {
    try {
      const track = await Track.findOneAndDelete({
        _id: req.params.id,
        ownerId: req.auth.sub,
      }).select("+storedName");

      if (!track) {
        console.warn(`[tracks] Suppression impossible : ${req.params.id}`);
        return res.status(404).json({ message: "Piste inconnue" });
      }

      // Dar Sout : les « J'aime » d'une piste supprimée n'ont plus de sens.
      try {
        const { deletedCount } = await Like.deleteMany({ trackId: track._id });
        if (deletedCount) console.log(`[tracks] ${deletedCount} « J'aime » retiré(s) avec la piste ${track.id}`);
      } catch (error) {
        console.error(`[tracks] « J'aime » de la piste ${track.id} non retirés`, error);
      }

      const audioPath = path.join(UPLOADS, track.storedName);
      try {
        await fsPromises.unlink(audioPath);
        console.log(`[tracks] Fichier supprimé : ${audioPath}`);
      } catch (error) {
        // L'exception n'est volontairement pas ignorée : l'administrateur doit
        // voir ce fichier orphelin si sa suppression échoue.
        console.error(`[tracks] Fichier audio non supprimé : ${audioPath}`, error);
        return res.status(500).json({
          message: "Métadonnée supprimée, mais fichier audio non supprimé",
        });
      }

      res.status(204).end();
    } catch (error) {
      console.error("[tracks] Erreur de suppression", error);
      next(error);
    }
  });

  // Mission 9 : amis, partage privé, commentaires horodatés, fil d'activité.
  registerSocialRoutes(app, auth);
  // Dar Sout : « J'aime » enregistrés dans le compte.
  registerLikeRoutes(app, auth);

  /** Gestionnaire central des erreurs connues de l'application. */
  app.use((error, _req, res, next) => {
    console.error("[error] Erreur reçue par le gestionnaire central", error);

    if (
      error instanceof multer.MulterError ||
      error?.message === "Format audio non accepté"
    ) {
      return res.status(400).json({ message: error.message });
    }
    if (error?.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    if (error?.name === "CastError") {
      return res.status(404).json({ message: "Ressource inconnue" });
    }

    next(error);
  });

  return app;
}
