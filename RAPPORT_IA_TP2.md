# Rapport d'usage de l'IA - TP2

TP réalisé seul (pas de binôme). Assistant utilisé : Claude Code, lancé dans le terminal, avec accès aux fichiers du projet.

Pour chaque mission : objectif, prompt principal, plan proposé par l'agent, vérifications réalisées, erreurs ou points corrigés, fichiers effectivement modifiés, preuve de fonctionnement, ce que je sais maintenant expliquer sans l'agent.

Captures dans `screenshots/tp2/`. Le détail technique (flux, tableau fichier/méthode, réponses aux questions mémoire / buffering / streaming) est dans `REPONSES_TP2.md`.

> Les prompts ci-dessous regroupent les consignes que j'ai données à l'agent au fil de la séance, rassemblées en une seule demande par mission.

---

## Méthode de travail

Même méthode qu'au TP1 :

1. **Comprendre avant de coder** : l'agent commence par m'expliquer le flux (composant → service → HttpClient → API) et me cite les fichiers et méthodes concernés.
2. **Ne pas réécrire ce qui existe** : le sujet précise que l'upload et la lecture sont déjà en place, je demande donc de compléter uniquement ce qui manque. Le backend n'est pas modifié.
3. **Tester moi-même** dans Chrome (Network, Payload, Headers) avant de valider.
4. **Un commit** avec uniquement les fichiers du TP (ni la ligne d'analytics d'`angular.json`, ni `backend/package-lock.json`).

---

## Mission 2 — Bibliothèque paginée

**Objectif** : afficher les pistes page par page avec une vraie pagination serveur (`GET /api/tracks?page=...&limit=...`), des Signals pour l'état, `@for` / `@empty` / `@if`, et des boutons « Précédent » / « Suivant » désactivés aux bornes.

**Prompt principal** :

```
On passe au TP2, Mission 2 (bibliothèque paginée).

1. Lis SUJET_ETUDIANT_TP2.md, API_CONTRACT.md et la route GET /api/tracks dans backend/src/app.js.
   Ne modifie pas le backend.
2. Explique-moi le flux : TracksPageComponent → TrackService.list(page, limit) → HttpClient
   → GET /api/tracks?page=...&limit=... → réponse { items, page, limit, total, pages }.
3. Vérifie ce qui existe déjà dans tracks-page.ts / .html et track.service.ts, et dis-moi ce qui manque.
4. Complète uniquement ce qui manque, en respectant les règles du projet (inject(), Signals, @if/@for/@empty) :
   - signals tracks, page, pages, loading et error ;
   - une nouvelle requête HTTP à chaque changement de page (interdit de tout charger puis découper) ;
   - boutons Précédent / Suivant désactivés aux bornes et pendant le chargement.
5. Vérifie que le build passe, puis dis-moi quoi regarder dans Network.
```

**Plan proposé par l'agent** :
1. Constat : `TrackService.list()` envoie déjà `page` et `limit`, mais le composant n'envoyait pas `limit` explicitement et n'avait pas de signal d'erreur.
2. Ajouter `limit = 5` et le signal `error`, avec un message affiché si le chargement échoue.
3. Dans `go(page)`, refuser une page hors bornes ou un clic pendant un chargement.
4. Après la réponse, reprendre `response.page` : c'est le serveur qui fait foi.

**Ce que j'ai vérifié moi-même** :
- Avec plus de 5 pistes et `limit=5` : 2 pages. Sur la page 1, « Précédent » est désactivé ; sur la page 2, « Suivant » est désactivé.
- Dans Network (filtre Fetch/XHR), chaque clic déclenche une nouvelle requête `tracks?page=1&limit=5`, puis `tracks?page=2&limit=5`.
- La réponse ne contient que 5 pistes au maximum : le découpage est bien fait par le serveur.

**Erreurs ou points corrigés** :
- Dans Network, certaines requêtes affichaient `304` au lieu de `200`. J'ai demandé à l'agent si c'était une erreur : non, c'est le navigateur qui réutilise sa copie en cache.
- Les options avancées (Paginator d'Angular Material, pagination Mongoose avec `aggregate-paginate-v2`) n'ont pas été faites : elles sont facultatives et la seconde impose de modifier le backend et le contrat d'API.

**Fichiers modifiés** : `tracks-page.ts`, `tracks-page.html`.

**Preuve** :

Pagination serveur dans Network (`page` change à chaque clic, `limit=5`) :

![Pagination dans Network](screenshots/tp2/pagination-network.png)

**Ce que je sais expliquer sans l'IA** :
- Pourquoi la pagination se fait côté serveur : on ne transfère que 5 pistes au lieu de toute la collection, ce qui reste rapide même avec beaucoup de pistes.
- Le rôle de chaque Signal (`tracks`, `page`, `pages`, `loading`, `error`) et pourquoi l'affichage se met à jour tout seul.
- La différence entre `@for` (afficher la liste), `@empty` (liste vide) et `@if` (chargement, erreur).
- Ce que veut dire un `304` dans Network.

---

## Mission 3 — Upload et lecture audio

**Objectif** : retrouver dans le code tout le mécanisme d'upload et de lecture déjà fourni, puis compléter ce qui manque côté frontend : validation avant l'envoi, états d'envoi, messages, cards responsives et lecteur robuste.

**Prompt principal** :

```
Mission 3 du TP2. Ne réimplémente pas ce qui existe déjà et ne modifie ni le backend ni le contrat HTTP.

1. D'abord l'analyse, sans écrire de code. Cite le fichier et la méthode pour :
   le choix du fichier, la construction du FormData, l'appel HTTP d'upload, la récupération du Blob,
   la création de l'ObjectURL, l'affectation au lecteur <audio> et la révocation de l'ancienne URL.
   Montre-moi aussi l'intercepteur qui ajoute le JWT à la requête audio, et explique pourquoi
   une URL placée directement dans src ne reçoit pas ce header.
2. Retrouve dans backend/src/app.js les contrôles de l'upload (champ audio, title, formats acceptés, 25 Mo)
   et vérifie que le FormData contient exactement audio et title.
3. Ensuite, complète uniquement ce qui manque côté frontend :
   - les mêmes vérifications que le backend avant l'appel HTTP, avec un message clair ;
   - état d'envoi, bouton désactivé, pas de double soumission ;
   - erreurs serveur et message de succès ;
   - formulaire vidé et retour à la page 1 après succès ;
   - cards responsives et accessibles (titre, nom d'origine, format, taille, date, lecture) ;
   - lecteur : morceau en cours, erreur audio compréhensible, révocation de l'ObjectURL à la destruction.
4. Vérifie le build et dis-moi comment tester chaque point dans Network.
```

**Plan proposé par l'agent** :
1. Tableau « étape → fichier / méthode » (repris dans `REPONSES_TP2.md`).
2. Dans `tracks-page.ts` : une méthode `validate()` avec les **mêmes règles** que le backend (MP3, WAV, OGG, M4A, 25 Mo), appelée dès le choix du fichier et avant l'envoi.
3. Signals `uploading`, `uploadError`, `uploadSuccess` ; `finalize` pour remettre `uploading` à `false` dans tous les cas.
4. Cards avec format lisible, taille en Ko / Mo et date (`DatePipe`).
5. Lecteur : signals `currentTrack`, `audioLoading`, `audioError`, gestion de l'événement `(error)` du `<audio>`, et `ngOnDestroy()` qui révoque la dernière `ObjectURL`.

**Ce que j'ai vérifié moi-même** :
- Upload d'un MP3 : un seul `POST /api/tracks`, et dans l'onglet Payload le corps est en `multipart/form-data` avec les champs `audio` et `title`.
- Double clic sur « Envoyer » : une seule requête part, le bouton est grisé pendant l'envoi.
- Fichier non audio : le message d'erreur s'affiche tout de suite et aucune requête ne part.
- Après succès : message « … a bien été ajoutée », formulaire vidé, retour à la page 1.
- Lecture : la requête `audio` contient le header `Authorization: Bearer …`, la réponse est un fichier audio, et « En cours : … » affiche le bon morceau.

**Erreurs ou points corrigés** :
- **Le `400` du backend n'était plus visible depuis l'interface** : comme Angular bloque désormais un fichier invalide avant l'envoi, la requête n'arrive jamais au serveur. Pour prouver que le backend vérifie quand même tout seul, j'ai envoyé la requête directement avec `curl`, sans passer par Angular : fichier texte → `400 « Format audio non accepté »`, sans fichier → `400`, sans token → `401`. C'est la preuve que la validation front n'est qu'un confort.
- **Message d'erreur de lecture** : avec `responseType: 'blob'`, le corps d'une réponse d'erreur est lui aussi un `Blob`, donc on ne peut pas lire directement le message JSON du backend. Le message affiché est donc choisi selon le statut (`404` → « introuvable ou ne vous appartient pas »).
- La ligne d'analytics ajoutée automatiquement par Angular CLI dans `angular.json` a été laissée hors du commit.

**Fichiers modifiés** : `tracks-page.ts`, `tracks-page.html`, `tracks-page.css`.

**Preuves** :

Upload en `multipart/form-data` avec les champs `audio` et `title` :

![Payload de l'upload](screenshots/tp2/upload-payload.png)

Lecture authentifiée : la requête `audio` porte le header `Authorization` :

![Lecture audio authentifiée](screenshots/tp2/audio-authorization.png)

Le backend refuse seul un fichier invalide (`curl`, sans Angular) :

![Preuve curl du 400](screenshots/tp2/curl-400.png)

**Ce que je sais expliquer sans l'IA** :
- Le flux de l'upload : `choose()` → `validate()` → `upload()` → `TrackService.upload()` construit le `FormData` → `POST /api/tracks` → multer vérifie le fichier côté backend.
- Pourquoi la validation frontend ne remplace jamais celle du backend : le front peut être contourné (curl, Postman, F12), je l'ai prouvé.
- Pourquoi on passe par `Blob` + `ObjectURL` : une URL mise directement dans `<audio src>` est chargée par le navigateur sans passer par l'intercepteur, donc sans token, et le backend répond `401`.
- Pourquoi il faut révoquer l'`ObjectURL` : sinon le fichier audio reste en mémoire même quand on ne l'écoute plus.
- La différence entre téléchargement complet d'un `Blob`, buffering du navigateur et streaming côté serveur (réponses détaillées dans `REPONSES_TP2.md`).

---

## Bilan sur l'usage de l'IA

- **Analyser avant de compléter** : le sujet insistait pour ne pas réécrire l'existant. Demander d'abord la carte « étape → fichier / méthode » m'a évité de refaire ce qui marchait déjà, et me sert directement pour l'oral (« où se trouve cette méthode ? »).
- **Prouver plutôt que croire** : quand la validation front a caché le `400`, je ne me suis pas contenté de lire le code du backend, je l'ai testé directement avec `curl`.
- **Comprendre ce que je vois dans les DevTools** : `304`, Payload multipart, header `Authorization`, réponse audio. Chaque élément observé dans Network correspond à une ligne du code que je sais retrouver.
