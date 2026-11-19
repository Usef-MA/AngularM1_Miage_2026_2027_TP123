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

### `GET /api/tracks/:id/audio` (modifiée)

Le flux audio est envoyé si l'utilisateur est le propriétaire **ou** si la piste est publique. Sinon `404`. La suppression (`DELETE`) reste réservée au propriétaire.

### `POST /api/tracks` (modifiée, Mission 7 : prises)

- **Format WebM accepté** (`audio/webm`, y compris `audio/webm;codecs=opus`) : c'est le format d'enregistrement du micro dans Chrome. Les paramètres après « ; » sont retirés du `mimeType` enregistré.
- **Champ multipart facultatif `basedOn`** : identifiant de la piste par-dessus laquelle la prise a été enregistrée. Elle doit exister et être accessible à l'utilisateur (la sienne, ou une piste publique).
- **Réponse 201** : la `Track`, qui contient désormais `basedOn` (identifiant ou `null`). `GET /api/tracks` et `GET /api/tracks/public` renvoient aussi `basedOn`.
- **Erreurs supplémentaires** : `400` « Piste d'origine inconnue » si `basedOn` est invalide, inexistant ou privé chez un autre utilisateur. Le fichier déjà reçu est alors supprimé du disque.

