import mongoose from "mongoose";

/*
 * Dar Sout : un « J'aime » relie un utilisateur à une piste qu'il peut lire
 * (la sienne, une piste publique ou une piste partagée avec lui). Un modèle à
 * part, plutôt qu'un tableau dans User, permet de trier les pistes aimées par
 * date et de retirer les « J'aime » d'une piste supprimée en une requête.
 */
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    trackId: { type: mongoose.Schema.Types.ObjectId, ref: "Track", required: true, index: true },
  },
  { timestamps: true },
);

// Un seul « J'aime » par personne et par piste : aimer deux fois ne crée pas de doublon.
schema.index({ userId: 1, trackId: 1 }, { unique: true });
// « Pistes aimées » : les plus récemment aimées d'abord.
schema.index({ userId: 1, createdAt: -1 });

export const Like = mongoose.model("Like", schema);
