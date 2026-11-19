import mongoose from "mongoose";

/*
 * Mission 9 : commentaire horodaté sur une piste (« à 1:32 ton bend est
 * faux »). `time` est la position dans la piste, en secondes : le commentaire
 * s'affiche à cet endroit de la forme d'onde.
 */
const schema = new mongoose.Schema(
  {
    trackId: { type: mongoose.Schema.Types.ObjectId, ref: "Track", required: true, index: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    time: { type: Number, required: true, min: 0, max: 86400 },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
  },
  { timestamps: true },
);

export const Comment = mongoose.model("Comment", schema);
