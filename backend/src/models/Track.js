import mongoose from "mongoose";

/*
 * Ce schéma conserve les métadonnées d'une piste. Le fichier audio lui-même
 * reste sur le disque ; storedName contient le nom technique utilisé côté
 * serveur et n'est jamais exposé par toPublic().
 */
const schema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true, select: false },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    // Mini-projet : une piste est privée par défaut. Seul son propriétaire
    // peut la rendre publique ; elle apparaît alors dans « Découvrir ».
    isPublic: { type: Boolean, default: false },
    // Mission 7 : une « prise » enregistrée par-dessus une autre piste garde
    // un lien vers cette piste d'origine (null pour une piste importée).
    basedOn: { type: mongoose.Schema.Types.ObjectId, ref: "Track", default: null },
    // Mission 9 : amis avec qui une piste privée est partagée.
    sharedWith: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], default: [] },
    // Dar Sout : tempo détecté par le navigateur après l'upload (null si inconnu).
    bpm: { type: Number, min: 40, max: 220, default: null },
  },
  { timestamps: true },
);

// Cet index accélère la liste des pistes d'un utilisateur triées par date.
schema.index({ ownerId: 1, createdAt: -1 });

// Mission 9 : « Partagées avec moi ».
schema.index({ sharedWith: 1, createdAt: -1 });

// Cet index sert la page « Découvrir » : pistes publiques, plus récentes d'abord.
schema.index({ isPublic: 1, createdAt: -1 });

/**
 * Convertit un document Mongoose en objet sûr pour le frontend.
 * L'identifiant MongoDB devient la propriété simple `id` attendue par Angular.
 */
schema.methods.toPublic = function () {
  console.debug(`[track-model] Préparation de la piste publique ${this.id}`);
  return {
    id: this.id,
    ownerId: String(this.ownerId),
    title: this.title,
    originalName: this.originalName,
    mimeType: this.mimeType,
    size: this.size,
    isPublic: this.isPublic === true,
    basedOn: this.basedOn ? String(this.basedOn) : null,
    sharedWith: (this.sharedWith ?? []).map(String),
    bpm: typeof this.bpm === "number" ? this.bpm : null,
    createdAt: this.createdAt,
  };
};

export const Track = mongoose.model("Track", schema);
