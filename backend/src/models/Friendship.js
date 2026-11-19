import mongoose from "mongoose";

/*
 * Mission 9 : lien d'amitié entre deux utilisateurs.
 * requester envoie la demande, recipient l'accepte. Tant qu'elle n'est pas
 * acceptée, la demande est « pending ». Une seule relation par paire
 * (dans un sens ou dans l'autre) : c'est vérifié par la route d'invitation.
 */
const schema = new mongoose.Schema(
  {
    requester: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["pending", "accepted"], default: "pending" },
  },
  { timestamps: true },
);

// Retrouver vite les relations d'un utilisateur, dans les deux sens.
schema.index({ requester: 1, recipient: 1 }, { unique: true });
schema.index({ recipient: 1, status: 1 });

export const Friendship = mongoose.model("Friendship", schema);
