# Contrat HTTP - TP1

Base : `/api`. Sauf inscription et connexion, envoyer `Authorization: Bearer <token>`.

Le contrat HTTP ne dépend pas du choix de persistance : le backend fourni utilise Mongoose et MongoDB. MongoDB conserve les utilisateurs et métadonnées ; les octets des fichiers audio restent sur le disque du serveur.

| Méthode | Route | Requête | Réponse principale |
|---|---|---|---|
| GET | `/health` | - | `{ "status": "ok" }` |
| POST | `/auth/register` | `{name,email,password}` | `201 {token,user}` |
| POST | `/auth/login` | `{email,password}` | `200 {token,user}` |
| GET | `/users/me` | JWT | `200 User` |
| PUT | `/users/me` | `{name}` + JWT | `200 User` |
| GET | `/tracks?page=1&limit=5` | JWT | `Page<Track>` |
| POST | `/tracks` | multipart : `audio`, `title`, `basedOn` (facultatif, mini-projet) | `201 Track` |
| GET | `/tracks/public?q=&page=1&limit=5` | JWT | `Page<PublicTrack>` (mini-projet) |
| PATCH | `/tracks/:id/visibility` | `{isPublic}` + JWT | `200 Track` (mini-projet) |
| PATCH | `/tracks/:id/bpm` | `{bpm}` + JWT | `200 Track` (Dar Sout) |
| GET | `/tracks/:id/audio` | JWT | flux audio (propriétaire, ou tout utilisateur si la piste est publique) |
| DELETE | `/tracks/:id` | JWT | `204` (bonus) |

`Page<Track>` contient `items`, `page`, `limit`, `total` et `pages`. Formats acceptés : MP3, WAV, OGG, M4A et WebM (mini-projet : prises enregistrées au micro dans Chrome), 25 Mo maximum.

Erreurs courantes : `400` validation, `401` authentification, `404` ressource, `409` email déjà utilisé.

## Mini-projet — pistes publiques / privées

`Track` contient désormais `isPublic` (booléen, `false` par défaut : toute piste est privée à sa création ; les pistes plus anciennes sans ce champ sont considérées privées).

### `GET /api/tracks/public`

- **Authentification** : JWT obligatoire.
- **Paramètres de requête** : `q` (facultatif, texte recherché dans le titre, insensible à la casse, 100 caractères maximum, caractères spéciaux traités littéralement), `page` (défaut 1), `limit` (défaut 5, maximum 20).
- **Réponse 200** : `Page<PublicTrack>`, pistes publiques de tous les utilisateurs, **les plus récentes d'abord** (« récemment ajoutées »). `PublicTrack` = `Track` + `ownerName` (nom du propriétaire, « Utilisateur inconnu » si le compte n'existe plus).
- **Erreurs** : `400` recherche trop longue, `401` JWT absent ou invalide.

### `PATCH /api/tracks/:id/visibility`

- **Authentification** : JWT obligatoire ; seul le propriétaire peut modifier sa piste.
- **Corps JSON** : `{ "isPublic": true }` ou `{ "isPublic": false }`.
- **Réponse 200** : la `Track` mise à jour.
- **Erreurs** : `400` `isPublic` absent ou non booléen, `401` JWT absent ou invalide, `404` identifiant invalide, piste inexistante ou appartenant à un autre utilisateur (on ne révèle pas son existence).

### `PATCH /api/tracks/:id/bpm` (Dar Sout)

- **Authentification** : JWT obligatoire ; seul le propriétaire peut modifier sa piste.
- **Corps JSON** : `{ "bpm": 96 }`, un nombre entre 40 et 220 (arrondi à l'entier). Le tempo est calculé par le navigateur (décodage de la piste + autocorrélation) après l'upload, ou à la première lecture d'une piste qui n'en a pas.
- **Réponse 200** : la `Track` mise à jour. Toutes les réponses `Track` / `PublicTrack` contiennent désormais `bpm` (nombre, ou `null` si inconnu).
- **Erreurs** : `400` `bpm` absent, non numérique ou hors de 40 à 220, `401` JWT absent ou invalide, `404` identifiant invalide, piste inexistante ou appartenant à un autre utilisateur.

### `GET /api/tracks/:id/audio` (modifiée)

Le flux audio est envoyé si l'utilisateur est le propriétaire **ou** si la piste est publique. Sinon `404`. La suppression (`DELETE`) reste réservée au propriétaire.

### `POST /api/tracks` (modifiée, Mission 7 : prises)

- **Format WebM accepté** (`audio/webm`, y compris `audio/webm;codecs=opus`) : c'est le format d'enregistrement du micro dans Chrome. Les paramètres après « ; » sont retirés du `mimeType` enregistré.
- **Champ multipart facultatif `basedOn`** : identifiant de la piste par-dessus laquelle la prise a été enregistrée. Elle doit exister et être accessible à l'utilisateur (la sienne, ou une piste publique).
- **Réponse 201** : la `Track`, qui contient désormais `basedOn` (identifiant ou `null`). `GET /api/tracks` et `GET /api/tracks/public` renvoient aussi `basedOn`.
- **Erreurs supplémentaires** : `400` « Piste d'origine inconnue » si `basedOn` est invalide, inexistant ou privé chez un autre utilisateur. Le fichier déjà reçu est alors supprimé du disque.

## Mission 9 — amis, partage privé, commentaires, activité

Toutes ces routes demandent un JWT (`401` sinon). Les identifiants invalides répondent `404` (ou `400` pour un corps invalide).

**Règle d'accès à une piste** (audio, commentaires, `basedOn`) : son propriétaire, tout le monde si elle est publique, ou un ami avec qui elle est **partagée** (`sharedWith`).

| Méthode | Route | Corps / paramètres | Réponse | Erreurs |
|---|---|---|---|---|
| GET | `/users/search?q=` | `q` : 2 à 50 caractères, recherché dans le nom | `200 [{ id, name, status, requestId }]` ; `status` = `none`, `friend`, `outgoing` ou `incoming`. **L'email n'est pas renvoyé.** | `400` |
| GET | `/friends` | — | `200 { friends: [{ id, name, requestId, since }], incoming: [...], outgoing: [...] }` | — |
| POST | `/friends/requests` | `{ userId }` | `201 { id, status: "pending" }`, ou `200 { status: "accepted" }` si l'autre m'avait déjà invité | `400` soi-même ou invalide, `404` inconnu, `409` déjà amis ou déjà invité |
| POST | `/friends/requests/:id/accept` | — | `200 { id, status: "accepted" }` | `404` si ce n'est pas une demande reçue en attente |
| DELETE | `/friends/:userId` | — | `204`. Retire l'ami, refuse ou annule une demande. Si c'était un ami, **les partages dans les deux sens sont arrêtés.** | `404` |
| GET | `/tracks/shared?page=&limit=` | — | `200 Page<PublicTrack>` : pistes que mes amis partagent avec moi (sans la liste des autres destinataires) | — |
| PUT | `/tracks/:id/shares` | `{ userIds: [...] }` (50 au maximum, **amis uniquement**) | `200 Track` avec `sharedWith`. La liste remplace l'ancienne : retirer un ami arrête le partage avec lui ; `[]` arrête tout. | `400` liste invalide ou non-ami, `404` pas ma piste |
| GET | `/tracks/:id/comments` | — | `200 [{ id, trackId, time, text, authorId, authorName, createdAt }]`, triés par position dans la piste | `404` piste inaccessible |
| POST | `/tracks/:id/comments` | `{ time, text }` : `time` en secondes (0 à 86 400), `text` de 1 à 500 caractères | `201 Comment` | `400`, `404` piste inaccessible |
| DELETE | `/comments/:id` | — | `204` (auteur du commentaire ou propriétaire de la piste) | `404` |
| GET | `/feed?limit=20` | `limit` : 1 à 50 | `200 [{ type, at, user, track, comment? }]`, du plus récent au plus ancien. `type` = `track` (piste publique d'un ami), `share` (piste partagée avec moi), `take` (prise enregistrée par-dessus une piste), `comment` (commentaire d'un ami sur une de mes pistes) | — |

`Track` contient désormais `sharedWith` (identifiants des amis destinataires) dans les réponses destinées à son propriétaire.

