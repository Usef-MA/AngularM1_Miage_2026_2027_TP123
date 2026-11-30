# Mini-projet — Dar Sout (دار الصوت), ex « Guitar Practice Cloud Studio »

Projet réalisé seul, à partir du prototype des TP1 à TP3 (utilisateurs, upload, lecture et suppression de pistes audio). Assistant utilisé : Claude Code.

Ce rapport suit la démarche demandée par le sujet (`SUJET_ETUDIANT_TP4.md`) : fonctionnalités, interfaces, choix techniques, découpage, puis le compte rendu de chaque mission avec ses tests.

---

## 1. Fonctionnalités retenues

L'application est déjà orientée guitare (« backing tracks »). J'ai donc choisi la piste **musique**, enrichie d'un peu de **partage**.

**Partie A — Lecteur audio « studio » (WebAudio API)**

| # | Fonctionnalité | Intérêt pour un guitariste |
|---|---|---|
| A1 | Forme d'onde de la piste, cliquable pour se déplacer | repérer intro / refrain et sauter à un passage |
| A2 | Vu-mètres stéréo gauche / droite | voir le niveau de chaque canal |
| A3 | Balance gauche / droite | décaler le mix d'un côté |
| A4 | Égaliseur 3 bandes (graves, médiums, aigus) | creuser les médiums pour mieux entendre sa guitare |
| A5 | Animation temps réel des fréquences | retour visuel sur ce qu'on entend |
| A6 *(bonus)* | Effets paramétrables (filtre, delay) | si le temps le permet |

**Partie B — Pistes publiques / privées**

| # | Fonctionnalité |
|---|---|
| B1 | Chaque piste est privée par défaut ; un interrupteur la rend publique |
| B2 | Page « Découvrir » : les pistes publiques de tous, les plus récentes d'abord |
| B3 | Recherche par titre dans les pistes publiques |
| B4 | Écoute d'une piste publique d'un autre utilisateur (sans pouvoir la supprimer) |

**D'abord écarté, puis réintégré** : la partie réseau social (amis, invitations, activité). Elle demande beaucoup de backend ; elle avait été écartée au départ pour privilégier des fonctionnalités terminées et testées. Après la Mission 5, le projet a pris une direction plus ambitieuse et elle est prévue en Mission 9 (voir le découpage).

## 2. Interfaces

- **Une interface inspirée d'Apple Music** : sobre, aérée, une seule couleur d'accent, thème clair ou sombre selon le réglage du système.
- **Une identité propre** : un accent vert d'eau inspiré du « Surf Green » (teinte classique des guitares électriques des années 60) et un logo maison, un médiator avec trois barres d'égaliseur.
- **Barre latérale** à gauche (Mes pistes, Profil, Déconnexion), qui devient une barre en haut sur petit écran.
- **Mes pistes** (page existante, enrichie) : grand titre, import sur une seule ligne, liste des pistes présentée comme une liste de morceaux (numéro, pochette, titre, format, taille, date), lecteur translucide fixé en bas de l'écran.
- **Découvrir** (nouvelle page) : barre de recherche + pistes publiques récentes, avec le même lecteur.
- **Le lecteur studio est un composant à part** (`audio-player`), réutilisé sur les deux pages.

```
┌ Menu : Mes pistes | Découvrir | Profil | Déconnexion ─────────────┐
│ ┌ Importer ┐  ┌ Mes pistes ────────────────────────────────────┐ │
│ │ titre    │  │ 1  ♪  YOUSSEF-1   MP3  3.4 Mo     ▶  🗑  🔒/🌍  │ │
│ │ fichier  │  └────────────────────────────────────────────────┘ │
│ └──────────┘                                                     │
│ ┌ Lecteur studio ──────────────────────────────────────────────┐ │
│ │ ▁▃▅▇▅▃▁▂▅▇▆▃▁ forme d'onde (clic = aller à)                  │ │
│ │ ▶  0:42 / 3:00          G ▮▮▮▮▯  D ▮▮▮▯▯ vu-mètres           │ │
│ │ Balance ◀─●─▶   Graves ─●─  Médiums ─●─  Aigus ─●─           │ │
│ │ ▂▄▆█▆▄▂▁▃▅ fréquences animées                                │ │
│ └──────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

## 3. Choix techniques

- **WebAudio API, sans bibliothèque externe.** Un service `AudioEngineService` construit la chaîne :
  `<audio>` → `MediaElementSource` → 3 filtres `BiquadFilter` (égaliseur) → `StereoPanner` (balance) → sortie.
  En parallèle, un `ChannelSplitter` alimente deux `AnalyserNode` (vu-mètres gauche et droite) et un troisième analyseur donne le spectre.
- **Pourquoi garder l'élément `<audio>`** : le chargement authentifié des TP2 / TP3 (Blob + ObjectURL, JWT ajouté par l'intercepteur) reste inchangé ; la WebAudio API se branche simplement dessus.
- **Forme d'onde** : le Blob déjà téléchargé est décodé une fois (`decodeAudioData`), puis résumé en une centaine de valeurs (puissance moyenne par tranche), dessinées dans un `<canvas>`.
- **Animations** (vu-mètres, spectre) : une boucle `requestAnimationFrame` lit les analyseurs et dessine dans des `<canvas>` ; elle s'arrête quand la piste est en pause pour ne pas consommer de CPU.
- **Public / privé** : un booléen `isPublic` (faux par défaut) ajouté au modèle `Track` du backend, une route pour le modifier et une route de recherche des pistes publiques. *(Un champ texte `visibility` avait d'abord été envisagé ; avec seulement deux états, un booléen est plus simple à valider et à tester.)* Chaque changement de route est documenté dans `API_CONTRACT.md`.
- **État** : Signals partout, comme dans les TP précédents.
- **Design** : toutes les couleurs sont des variables CSS définies une seule fois dans `styles.css` ; aucune couleur en dur dans les composants. Le thème sombre ne fait que redéfinir ces variables dans `@media (prefers-color-scheme: dark)`.

## 4. Découpage en missions

| Mission | Contenu | État |
|---|---|---|
| M1 | Identité visuelle et refonte de toutes les pages | ✅ terminée |
| M2 | Moteur audio + lecteur studio (lecture, balance, égaliseur) | ✅ terminée |
| M3 | Visualisations : forme d'onde cliquable, vu-mètres, spectre | ✅ terminée |
| M4 | Backend : visibilité des pistes + recherche des pistes publiques | ✅ terminée |
| M5 | Page « Découvrir » + interrupteur public / privé + pochettes générées | ✅ terminée |
| M5 bis | Identité marocaine « Zellige » : pochettes en carreaux, filigrane, chargement, arc, préréglages Gnaoua / Chaâbi | ✅ terminée |
| M5 ter | Tadelakt (tons sable), lecteur aux couleurs de la piste, salutation en darija, reflet d'émail, pochette vivante | ✅ terminée |
| M6 | Outils de pratique : boucle A-B sur la forme d'onde, vitesse sans changer la tonalité, entraîneur de vitesse | ✅ terminée |
| M7 | Enregistrer sa prise par-dessus une piste + simulateur d'ampli (Clean / Crunch / Disto) | ✅ terminée |
| M8 | Écran « En lecture » plein écran à la lumière de lanterne (fait avant M6 à ma demande) | ✅ terminée |
| M9 | Social : amis, partage privé (avec arrêt), fil d'activité, commentaires horodatés | ✅ terminée |
| M10 | *(bonus)* Accordeur au micro, métronome | ✅ terminée |

**Nouvelle direction après la Mission 5.** Le style « à la Apple Music » est gardé, mais l'application devient **le studio de répétition du guitariste** : on n'y écoute plus seulement des pistes, on y **travaille** (boucle, vitesse), on **joue par-dessus** (enregistrement, ampli) et on **partage ses prises** (Découvrir, amis). La partie réseau social, d'abord écartée, est réintégrée (M9).

Chaque mission ajoute ses tests unitaires et complète ce rapport.

---

## Mission 1 — Identité visuelle

**Objectif** : donner au projet une interface simple, claire et soignée avant d'ajouter les nouvelles fonctionnalités.

**Démarche** : une première version (« Ampli de nuit » : fond noir, ambre, polices condensées) a été abandonnée : trop chargée et trop « effet de style ». J'ai repris l'interface en suivant les principes de design d'Apple Music : le contenu d'abord, de l'espace, peu de bordures, une hiérarchie claire par la taille et la graisse du texte.

**Ce qui a été fait** :
- **Couleur et logo à nous** : pour ne pas copier Apple, l'accent est un vert d'eau inspiré du « Surf Green » des guitares des années 60 (contraste vérifié : 5 pour 1 sur fond blanc, au-dessus du minimum de 4,5 demandé pour l'accessibilité). Le logo est un médiator avec trois barres d'égaliseur : la guitare et le son, dessiné en SVG.
- **Variables CSS** dans `src/styles.css` : couleurs (`--bg`, `--sidebar`, `--fill`, `--accent`…), rayons, ombre. Le **thème sombre** redéfinit seulement ces variables dans `@media (prefers-color-scheme: dark)` : le site suit automatiquement le réglage du système.
- **Police du système** (`-apple-system`, San Francisco sur Mac, Segoe UI sous Windows) : rien à télécharger, rendu natif ; les polices Google ont été retirées de `index.html`.
- **Barre latérale** (`app.html` / `app.css`) quand l'utilisateur est connecté : icône de l'app, sections « Bibliothèque » et « Compte », lien actif surligné (`routerLinkActive`), Déconnexion en bas. Non connecté : seulement la carte de connexion au centre.
- **Connexion / Inscription** : carte centrée avec l'icône de l'app, champs gris sans bordure façon macOS, bouton plein.
- **Mes pistes** : grand titre + nombre de pistes (`total` de l'API), import sur une ligne, liste des pistes en colonnes avec une pochette par défaut (carré gris avec une note, comme dans Musique). La piste en cours est en rouge et son numéro est remplacé par un petit égaliseur animé en CSS. Le bouton supprimer n'apparaît qu'au survol de la ligne. Double-clic sur une ligne pour la lire.
- **Lecteur** fixé en bas, translucide (`backdrop-filter: blur`), qui apparaît avec une petite animation.
- **Profil** : grand cercle avec l'initiale, informations dans une liste groupée comme les Réglages d'iOS, champ « Nouveau nom » pré-rempli (un `effect()` qui n'écrase pas une saisie en cours).
- **Champ fichier** : le vrai `<input type="file">` est caché visuellement mais reste accessible au clavier.
- **Accessibilité** : contrastes suffisants dans les deux thèmes, contour de focus visible, animations désactivées si l'utilisateur a demandé `prefers-reduced-motion`.
- **Responsive** : sous 820 px, la barre latérale passe en haut et les colonnes secondaires de la liste sont masquées.

**La logique n'a pas changé** : seuls le HTML et le CSS ont été modifiés (plus le pré-remplissage du profil) ; les signals, formulaires et services des TP précédents sont identiques.

**Fichiers modifiés** : `index.html`, `styles.css`, `app.html` / `.css` / `.ts`, `login-page.html` / `.css`, `register-page.html` / `.css`, `profile-page.html` / `.css` / `.ts`, `tracks-page.html` / `.css` / `.ts`.

**Tests ajoutés** (`profile-page.spec.ts`) :

| Test | Attendu | Observé |
|---|---|---|
| Pré-remplissage du nom quand l'utilisateur est connu | le champ contient « Youssef » | ✅ conforme |
| Une saisie en cours n'est pas écrasée | le champ garde « Nouveau nom » | ✅ conforme |

**Résultats** : `ng test` → 9 tests sur 9 réussis (7 des TP précédents + 2 nouveaux). `ng build` → OK. Rendu vérifié par captures d'écran en thème clair et sombre.

---

## Mission 2 — Moteur audio et lecteur studio

**Objectif** : remplacer le lecteur `<audio controls>` du navigateur par un lecteur à nous, qui passe par la WebAudio API pour régler le son (égaliseur 3 bandes, balance gauche / droite).

**Architecture : deux pièces séparées**

| Pièce | Rôle |
|---|---|
| `AudioEngineService` (`shared/services/audio-engine.service.ts`) | **Le son.** Un seul élément `<audio>` pour toute l'application, branché sur la WebAudio API. Expose l'état en signals : `playing`, `currentTime`, `duration`, `volume`, `balance`, `eq`, `error`. |
| `AudioPlayerComponent` (`components/audio-player/`) | **L'affichage.** Il lit les signals du moteur et lui transmet les clics. Aucun calcul audio dedans, donc réutilisable tel quel sur la future page « Découvrir ». |

**La chaîne WebAudio** (construite une seule fois, au premier chargement) :

```
<audio> → MediaElementSource → graves → médiums → aigus → StereoPanner → Gain → haut-parleurs
                               lowshelf  peaking   highshelf  (balance)   (volume)
                               200 Hz    1 kHz     4 kHz
```

- Chaque bande de l'égaliseur est un `BiquadFilterNode` réglable de −12 à +12 dB.
- La chaîne n'est créée qu'une fois : un élément `<audio>` ne peut être relié qu'à **une seule** `MediaElementSource` ; la recréer à chaque piste provoquerait une erreur.
- Les réglages faits avant la première lecture sont appliqués au moment de la création des nœuds.
- `AudioContext.resume()` est appelé à chaque lecture : les navigateurs gardent le son coupé tant que l'utilisateur n'a pas interagi avec la page.
- Le chargement authentifié du TP3 ne change pas : la page télécharge le Blob avec le JWT, crée une URL locale et la donne au lecteur.

**Interface du lecteur** :
- Barre en bas de l'écran : titre, bouton lecture / pause, barre de progression cliquable (avec temps écoulé et durée), volume, bouton « Studio ».
- **Panneau Studio** (s'ouvre au-dessus de la barre) : 3 faders verticaux pour l'égaliseur, balance G / D (double-clic pour recentrer), bouton « Réinitialiser ».
- **Préréglages pensés pour un guitariste** : « À plat », « Jouer par-dessus » (médiums −8 dB : la guitare de la piste recule pour laisser la place à la sienne), « Guitare en avant », « Plus de basse ». Le préréglage actif est surligné.
- Sliders `input type="range"` natifs, stylés façon macOS : accessibles au clavier sans code en plus.
- Dans la liste, recliquer sur la piste en cours la met en pause (sans la retélécharger) ; l'icône passe de ▶ à ❚❚ et le petit égaliseur animé se fige pendant la pause.
- Quitter la page ou supprimer la piste en cours arrête la musique.

**Fichiers** : nouveaux `audio-engine.service.ts`, `audio-player.ts` / `.html` / `.css` ; modifiés `tracks-page.ts` / `.html` / `.css`.

**Tests ajoutés** : jsdom (le faux navigateur des tests) ne connaît pas la WebAudio API ; le test du moteur la remplace par un faux `AudioContext` qui note comment les nœuds sont branchés.

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `audio-engine.service.spec.ts` | Ordre de la chaîne | source → lowshelf → peaking → highshelf → panner → gain → sortie | ✅ conforme |
| | Plusieurs pistes | un seul `AudioContext` créé | ✅ conforme |
| | Réglage d'une bande | le bon filtre reçoit la valeur, limitée à ±12 dB | ✅ conforme |
| | Réglages avant la 1ʳᵉ piste | appliqués à la création de la chaîne | ✅ conforme |
| | `resetStudio()` | balance 0, égaliseur à plat | ✅ conforme |
| `audio-player.spec.ts` | `formatTime()` | `187` → `3:07`, `NaN` → `0:00` | ✅ conforme |
| | Nouvelle URL | `engine.load()` appelé avec chaque URL | ✅ conforme |
| | Bouton lecture / pause | appelle `engine.toggle()` | ✅ conforme |
| | Bouton Studio | ouvre (3 faders, `aria-expanded="true"`) puis ferme le panneau | ✅ conforme |
| | Préréglage « Jouer par-dessus » | égaliseur à +2 / −8 / 0 et préréglage actif | ✅ conforme |
| | Destruction du lecteur | `engine.stop()` appelé | ✅ conforme |
| `tracks-page.spec.ts` | Reclic sur la piste en cours | pause via `toggle()`, aucune nouvelle requête HTTP | ✅ conforme |

**Résultats** : `ng test` → 21 tests sur 21 réussis (9 précédents + 12 nouveaux). `ng build` → OK. Vérifié dans le navigateur : la piste se lit, les faders et les préréglages modifient le son en direct, en thème clair et sombre.

---

## Mission 3 — Visualisations

**Objectif** : voir le son. Une forme d'onde cliquable pour se déplacer dans la piste, des vu-mètres gauche / droite et un spectre de fréquences animé en temps réel.

**Où les voir** :
- **Forme d'onde** : elle remplace la barre de progression du lecteur. La partie déjà écoutée est en vert d'eau ; cliquer ou glisser dessus déplace la lecture.
- **Vu-mètres G / D** : dans la barre du lecteur, à côté du volume. Vert d'eau, puis jaune et rouge près du maximum, comme sur une console.
- **Spectre** : en haut du panneau Studio, des graves (gauche) aux aigus (droite). Bouger un fader de l'égaliseur fait monter ou descendre la zone correspondante : on **voit** l'effet du réglage.

**Comment ça marche**

1. **Analyseurs dans le moteur** : `AudioEngineService` branche, après le volume, un séparateur gauche / droite vers deux `AnalyserNode` (vu-mètres) et un troisième `AnalyserNode` (spectre). Ils mesurent le son *final* : la balance fait baisser un vu-mètre, l'égaliseur change le spectre.
   ```
   … → balance → volume → haut-parleurs
                        ├→ séparateur G/D → analyseur G, analyseur D   (vu-mètres)
                        └→ analyseur                                  (spectre)
   ```
2. **Calculs isolés dans des fonctions pures** (`shared/utils/audio-analysis.ts`), testables sans navigateur :
   - `computeWaveform()` : découpe la piste en tranches et garde la **puissance moyenne** de chacune. Pas le pic : la musique actuelle est mixée si fort que les pics touchent tous le maximum, et la forme d'onde serait un rectangle plein.
   - `levelFromSamples()` : niveau moyen (RMS) converti en **décibels**, de −60 dB (vide) à 0 dB (plein). On passe par les décibels parce que l'oreille perçoit le volume de façon logarithmique.
   - `spectrumBars()` : regroupe les fréquences en barres sur une **échelle logarithmique** de 40 Hz à 16 kHz, comme l'oreille (sinon les graves tiendraient dans 2 barres).
3. **Boucle d'animation** : `requestAnimationFrame` (environ 60 images par seconde, calée sur l'écran) lit les analyseurs et dessine. Elle **ne tourne que pendant la lecture** : en pause, elle s'arrête et les vu-mètres retombent à 0. L'application est *zoneless* : cette boucle ne relance pas la détection de changements d'Angular à chaque image.
4. **Dessin** :
   - Spectre et forme d'onde dans des `<canvas>`, dessinés à la résolution réelle de l'écran (×2 sur Retina) pour rester nets.
   - Les couleurs sont lues dans les variables CSS : les dessins suivent le thème clair / sombre, y compris si on le change pendant l'écoute.
   - La forme d'onde est redessinée par un `afterRenderEffect` quand la position, les données ou la taille de la fenêtre changent.
   - Les vu-mètres sont de simples éléments HTML : on met à jour une variable CSS `--level` à chaque image, et le CSS fait le reste (dégradé découpé avec `clip-path`). Ils montent tout de suite et redescendent doucement, pour ne pas clignoter.
5. **Accessibilité** : la forme d'onde est un dessin, mais un `input type="range"` transparent est posé par-dessus. Il reçoit les clics et les flèches du clavier, et les lecteurs d'écran l'annoncent comme « Position dans la piste ».

**Fichiers** : nouveau `shared/utils/audio-analysis.ts` ; modifiés `audio-engine.service.ts`, `audio-player.ts` / `.html` / `.css`.

**Tests ajoutés** (jsdom ne sait ni jouer de son ni dessiner dans un canvas : le son passe par le faux `AudioContext` de la Mission 2, et `getContext()` est remplacé pour renvoyer `null`) :

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `audio-analysis.spec.ts` | `computeWaveform()` | une valeur par tranche, la plus forte vaut 1 | ✅ conforme |
| | Canaux G + D | mélangés ; aucun canal → liste vide | ✅ conforme |
| | `levelFromSamples()` | silence → 0, plein → 1, −30 dB → 0,5 | ✅ conforme |
| | `spectrumBars()` | un son grave (94 Hz) allume les premières barres seulement | ✅ conforme |
| `audio-engine.service.spec.ts` | Branchement des analyseurs | volume → sortie + séparateur + analyseur ; séparateur → analyseurs G et D | ✅ conforme |
| | `readLevels()` | [0, 0] avant la 1ʳᵉ piste, puis le niveau de chaque canal | ✅ conforme |
| `audio-player.spec.ts` | Nouvelle piste | `engine.waveform()` appelé, résultat affiché | ✅ conforme |
| | Clic sur la forme d'onde | `engine.seek(90)` | ✅ conforme |
| | Animation | vu-mètres à 0,5 / 0,25 pendant la lecture, retour à 0 en pause | ✅ conforme |

**Résultats** : `ng test` → 30 tests sur 30 réussis (21 précédents + 9 nouveaux). `ng build` → OK. Vérifié dans le navigateur, en thème clair et sombre : la forme d'onde montre le relief du morceau, les vu-mètres suivent la musique (le canal droit baisse quand la balance va à gauche) et le spectre se creuse dans les médiums avec le préréglage « Jouer par-dessus ».

---

## Mission 4 — Backend : pistes publiques et recherche

**Objectif** : préparer côté API tout ce dont la page « Découvrir » (Mission 5) aura besoin : rendre une piste publique ou privée, lister les pistes publiques récentes, les rechercher par titre et pouvoir écouter celle d'un autre utilisateur.

**Ce qui a été fait**

| Élément | Détail |
|---|---|
| Modèle `Track` | nouveau champ `isPublic: Boolean`, `false` par défaut ; nouvel index `{ isPublic: 1, createdAt: -1 }` qui correspond exactement à la requête de « Découvrir » |
| `GET /api/tracks/public?q=&page=&limit=` | pistes publiques de tous les utilisateurs, les plus récentes d'abord, avec le nom du propriétaire (`ownerName`, obtenu par `populate`) |
| `PATCH /api/tracks/:id/visibility` | corps `{ isPublic: true \| false }`, réservé au propriétaire |
| `GET /api/tracks/:id/audio` (modifiée) | accessible au propriétaire **ou** à tout utilisateur connecté si la piste est publique |
| `GET /api/tracks` | renvoie aussi `isPublic` ; une piste créée avant la mission (sans ce champ) est considérée privée |
| `API_CONTRACT.md` | les trois routes sont documentées : authentification, paramètres, corps, réponses, erreurs |

**Flux d'une recherche** : `GET /api/tracks/public` → middleware `auth` (JWT) → validation de `page`, `limit` et `q` → filtre `{ isPublic: true, title: /texte/i }` → `Track.find().sort().skip().limit().populate()` → MongoDB → `Page<PublicTrack>`.

**Choix techniques et sécurité**

- **Fonctions pures dans `src/lib/track-queries.js`** : `parsePagination`, `normalizeSearch`, `escapeRegex`, `buildPublicFilter`, `pageResult`. La pagination de `GET /api/tracks` utilise désormais les mêmes fonctions (moins de duplication).
- **Recherche sûre** : le texte est limité à 100 caractères (sinon `400`) et ses caractères spéciaux sont échappés. Sans cela, « `(solo` » ferait planter la requête et « `.*` » renverrait toutes les pistes. Une valeur qui n'est pas du texte (ex. `?q=a&q=b`) est ignorée.
- **Recherche par expression régulière plutôt qu'un index texte MongoDB** : elle trouve aussi un morceau de mot (« blu » trouve « Blues ») et ne demande aucune configuration dans Atlas. C'est suffisant pour le volume d'un mini-projet.
- **Ne rien révéler** : modifier la piste d'un autre utilisateur, ou écouter une piste privée qui n'est pas à soi, répond `404` comme une piste inexistante, et non `403`. On ne peut donc pas deviner les identifiants des pistes privées.
- **Identifiants vérifiés** avec `mongoose.isValidObjectId` avant toute requête (recommandation de `best-practices.md`).
- **La suppression reste réservée au propriétaire** : `DELETE` n'a pas été modifiée.
- **Ordre des routes** : `/api/tracks/public` est déclarée avant les routes `/api/tracks/:id/...`.

**Tests ajoutés** (`backend/test/tracks-public.test.js`, lancés avec `npm test`). Ils n'ont pas besoin de MongoDB : les méthodes Mongoose (`find`, `countDocuments`, `findOneAndUpdate`, `findOne`) sont remplacées par des faux avec `mock` de `node:test`. Chaque test vérifie **la requête envoyée à MongoDB** et **la réponse HTTP**.

| Groupe | Test | Attendu | Observé |
|---|---|---|---|
| Fonctions pures | `parsePagination` | défauts 1 / 5, bornes 1 et 20, décimaux arrondis | ✅ conforme |
| | `escapeRegex` | `a.b*(c)` → `a\.b\*\(c\)` | ✅ conforme |
| | `normalizeSearch` | espaces retirés, tableau ignoré, 101 caractères → `null` | ✅ conforme |
| | `buildPublicFilter` | toujours `isPublic: true`, titre insensible à la casse | ✅ conforme |
| | `pageResult` | au moins 1 page, arrondi supérieur | ✅ conforme |
| Modèle | Nouvelle piste | `isPublic` vaut `false`, `storedName` jamais exposé | ✅ conforme |
| | Index | `{ isPublic: 1, createdAt: -1 }` déclaré | ✅ conforme |
| `GET /tracks/public` | Sans JWT | `401` | ✅ conforme |
| | Recherche de 101 caractères | `400`, aucune requête MongoDB | ✅ conforme |
| | Liste page 2, limit 2 | filtre `{ isPublic: true }`, tri `createdAt: -1`, `skip(2)`, `ownerName` présent, `_id` absent, propriétaire supprimé → « Utilisateur inconnu » | ✅ conforme |
| | Recherche `  solo (live) ` | regex `solo \(live\)`, option `i` | ✅ conforme |
| `GET /tracks` | Ancienne piste sans champ | `isPublic: false` | ✅ conforme |
| `PATCH …/visibility` | `{}`, `"true"`, `1` | `400`, aucune écriture | ✅ conforme |
| | Identifiant invalide | `404`, aucune écriture | ✅ conforme |
| | Piste d'un autre | `404` | ✅ conforme |
| | Propriétaire | filtre `{ _id, ownerId }`, `$set: { isPublic: true }`, `200` | ✅ conforme |
| `GET …/audio` | Filtre d'accès | `{ _id, $or: [{ ownerId }, { isPublic: true }] }` | ✅ conforme |
| | Identifiant invalide | `404` sans requête MongoDB | ✅ conforme |

**Résultats** : `npm test` → 20 tests sur 20 réussis (2 précédents + 18 nouveaux).

---

## Mission 5 — Page « Découvrir » et partage public

**Objectif** : utiliser l'API de la Mission 4 dans Angular : partager une piste en un clic et parcourir / rechercher les pistes de la communauté.

**Ce qui a été fait**

- **Interrupteur public / privé** dans « Mes pistes » : une icône par ligne, **cadenas** (privée) ou **globe** vert (publique), et une étiquette « Publique » à côté du titre. La ligne n'est mise à jour **qu'après la réponse du serveur** : l'icône montre toujours l'état réel. Un SnackBar confirme (« … est publique : tout le monde peut la trouver dans Découvrir »). Un second clic pendant la requête est ignoré.
- **Page « Découvrir »** (`/discover`, nouveau lien dans la barre latérale) :
  - sans recherche : **« Récemment ajoutées »**, les pistes publiques de tous, les plus récentes d'abord ;
  - **recherche pendant la frappe** : barre arrondie avec loupe et bouton « effacer » ; titre « Résultats pour « … » » et nombre de pistes ;
  - **grille de pochettes** façon Apple Music : titre écrit en grand sur la pochette, propriétaire (« Vous » pour mes pistes) et date dessous ; bouton lecture qui apparaît au survol ; petite animation d'apparition ;
  - **« Afficher plus »** ajoute la page suivante à la suite (plus naturel qu'une pagination pour parcourir) ;
  - même lecteur studio que « Mes pistes » (forme d'onde, vu-mètres, égaliseur).
- **Pochettes générées** (`shared/utils/cover-art.ts`) : chaque piste reçoit un **dégradé unique calculé à partir de son identifiant** (hachage FNV-1a → deux teintes voisines et un angle). La même piste a toujours la même pochette, sur toutes les pages et pour tous les utilisateurs, sans stocker la moindre image. Elles remplacent aussi les carrés gris de « Mes pistes ».

**Choix techniques**

- **Recherche** : `valueChanges` du champ → `debounceTime(300 ms)` (une requête quand l'utilisateur fait une pause, pas une par touche) → `distinctUntilChanged` (pas de requête si le texte n'a pas changé) ; `takeUntilDestroyed` arrête l'écoute en quittant la page.
- **Réponses dans le désordre** : une nouvelle recherche **annule la requête précédente** encore en cours. Une réponse lente à « b » ne peut donc pas écraser les résultats de « blues ».
- `q` n'est envoyé que s'il est rempli ; le champ est limité à 100 caractères comme côté serveur.
- **404 en lecture** : si une piste a été supprimée ou repassée en privé entre-temps, le lecteur affiche « … n'est plus disponible ».
- La logique de lecture est pour l'instant dupliquée entre les deux pages ; elle sera regroupée dans un service unique en Mission 8 (lecteur global « En lecture » qui continue de jouer quand on change de page).

**Fichiers** : nouveaux `components/discover-page/*`, `shared/utils/cover-art.ts` ; modifiés `track.model.ts` (`isPublic`, `ownerId`, `PublicTrack`), `track.service.ts` (`discover()`, `setVisibility()`), `tracks-page.*`, `routes.ts`, `app.html`.

**Tests ajoutés**

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `cover-art.spec.ts` | `hashString` | stable, deux textes proches → valeurs différentes | ✅ conforme |
| | `coverFor` même identifiant | même pochette | ✅ conforme |
| | `coverFor` | dégradé CSS, teinte entre 0 et 359 | ✅ conforme |
| | 50 pistes | plus de 30 teintes différentes | ✅ conforme |
| `track.service.spec.ts` | `discover('   ')` | GET `/api/tracks/public` sans `q` | ✅ conforme |
| | `discover('  blues ')` | `q=blues`, `page=2` | ✅ conforme |
| | `setVisibility('t1', true)` | PATCH `/api/tracks/t1/visibility`, corps `{ isPublic: true }` | ✅ conforme |
| `discover-page.spec.ts` | Ouverture | « Récemment ajoutées », 2 pochettes avec dégradé, nom du propriétaire | ✅ conforme |
| | Ma propre piste | « Vous » | ✅ conforme |
| | Frappe « b », « bl », « blues » | aucune requête avant 300 ms, puis **une seule** avec `q=blues` ; « Aucun résultat » | ✅ conforme |
| | « Afficher plus » | requête `page=2`, pistes ajoutées à la suite, bouton masqué à la fin | ✅ conforme |
| | Nouvelle recherche pendant une requête | requête précédente annulée | ✅ conforme |
| | Clic sur une pochette | audio chargé, tuile marquée « en lecture » | ✅ conforme |
| | Audio en 404 | « … n'est plus disponible. » | ✅ conforme |
| `tracks-page.spec.ts` | Interrupteur | PATCH `isPublic: true`, double clic ignoré, badge « Publique », `aria-pressed="true"` | ✅ conforme |
| | Erreur 500 | la piste reste privée, interrupteur réactivé | ✅ conforme |

**Résultats** : `ng test` → 46 tests sur 46 réussis (30 précédents + 16 nouveaux). `ng build` → OK. Backend : `npm test` → 20 sur 20.

---

## Mission 5 bis — Identité marocaine « Zellige »

**Pourquoi** : l'interface à la Apple Music était propre mais trop générique. L'idée est d'y glisser mes origines marocaines **dans les détails**, sans toucher à la structure, à la police ni à la fluidité.

**Démarche** : avant de modifier l'application, plusieurs directions ont été montrées sur une page d'aperçu :
- zellige ;
- dunes du Sahara dessinées à partir de la forme d'onde ;
- tapis berbère Beni Ouarain ;
- tons sable « tadelakt » et lanterne.

La direction **zellige** a été retenue. Les trois nouveaux logos proposés ont été refusés : le logo d'origine (médiator et égaliseur) est conservé.

**Ce qui a été fait**

- **Pochettes en carreaux de zellige** (remplacent les dégradés de la Mission 5). Chaque piste a son carreau, calculé à partir de son identifiant :
  - une palette parmi 8, construites sur 6 couleurs marocaines : vert de Fès, bleu Majorelle, terre de Marrakech, safran, chaux, nuit ;
  - un motif parmi 3 : étoiles et croix, rosace, khatam (étoile à 8 branches) ;
  - 2 à 4 carreaux par côté, parfois inclinés de 22,5° ;
  - des joints entre les pièces et un reflet d'émail.

  Toujours le même carreau pour la même piste, sans stocker d'image. On les voit dans « Mes pistes » (petites, sans ombre) et dans « Découvrir » (grandes, avec une ombre en bas pour la lisibilité du titre).
- **Étoile de zellige en filigrane** (3 à 7 % d'opacité) en bas de la barre latérale et en haut à droite des pages ; masquée sur mobile.
- **Chargement** : une étoile qui tourne (`app-loader`) à la place du texte « Chargement… ». Le texte reste annoncé aux lecteurs d'écran (`role="status"`).
- **Listes vides** : une porte en arc marocain avec une étoile.
- **Avatar du profil** dans un **arc outrepassé** (« fer à cheval »), aux couleurs de l'app, à la place du cercle gris.
- **Préréglages d'égaliseur** « **Gnaoua** » (graves en avant, pour le guembri) et « **Chaâbi** » (médiums et aigus, pour le violon et le banjo).
- Le vert de l'app est rebaptisé « vert de Fès » (il était déjà très proche de celui des zelliges) ; la palette marocaine est déclarée en variables CSS dans `styles.css`.

**Choix techniques**

- **Fonctions pures** dans `shared/utils/cover-art.ts` : `hashString` (FNV-1a), `seededRandom` (mulberry32, hasard reproductible), `zelligeFor(seed)` (choix du carreau), `starPoints` (sommets d'une étoile à 8 branches), puis `drawZellige(ctx, size, spec, scrim)` qui dessine dans un canvas 2D.
- **Composant `app-cover`** : il prend la taille que lui donne le CSS et dessine à la résolution réelle de l'écran (net sur Retina). Il redessine quand la piste change ou quand sa taille change (`ResizeObserver`, par exemple quand la grille change de nombre de colonnes).
- **Composant `app-khatam`** : l'étoile en SVG, couleur du texte (`currentColor`) ; réutilisé par le filigrane, le chargement et les listes vides.
- Le filigrane est derrière le contenu grâce à `isolation: isolate` et `z-index: -1` ; `overflow-x: clip` évite un défilement horizontal.
- L'arc de l'avatar est un `clip-path: path(...)` : aucune image.

**Tests ajoutés ou modifiés**

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `cover-art.spec.ts` | `hashString` | stable, textes proches → valeurs différentes | ✅ conforme |
| | `seededRandom` | même graine → même suite, valeurs dans [0, 1[ | ✅ conforme |
| | `zelligeFor` même identifiant | même carreau | ✅ conforme |
| | `zelligeFor` sur 100 pistes | palette, motif, nombre de carreaux et inclinaison toujours dans les choix prévus | ✅ conforme |
| | Variété sur 60 pistes | au moins 6 palettes et les 3 motifs utilisés | ✅ conforme |
| | `starPoints` | 16 sommets, alternance rayon extérieur / intérieur | ✅ conforme |
| | `drawZellige` | fond à la couleur de la palette, puis plus de 10 pièces remplies | ✅ conforme |
| | Ombre du bas | dessinée seulement si demandée | ✅ conforme |
| `cover.spec.ts` | Rendu | canvas présent, fond à la couleur de la palette de la piste | ✅ conforme |
| | Sans ombre | un rectangle de moins | ✅ conforme |
| | Pas de contexte 2D | aucune erreur | ✅ conforme |
| `loader.spec.ts` | Rendu | `role="status"`, étoile SVG, texte annoncé | ✅ conforme |
| `discover-page.spec.ts` | Ouverture (modifié) | chaque pochette contient un carreau zellige | ✅ conforme |

**Résultats** : `ng test` → 54 tests sur 54 réussis. `ng build` → OK.

---

## Mission 5 ter — Tadelakt et détails vivants

**Démarche** : comme pour le zellige, les idées ont d'abord été montrées sur la page d'aperçu, chacune avec une démo manipulable, puis validées avant d'être intégrées. L'« écran En lecture à la lanterne » est validé aussi, mais il sera fait en Mission 8 avec l'écran plein écran.

**Ce qui a été fait**

- **Tadelakt** : les gris froids d'Apple deviennent des **neutres sable** : fond `#fbf8f3`, barre latérale `#f2ebe1`, texte brun très foncé ; en sombre, brun nuit `#1f1b18`. Une **texture d'enduit à la chaux** très légère couvre le fond et la barre latérale. C'est un bruit SVG (`feTurbulence`) dans une variable CSS `--plaster` : aucune image à télécharger. Seules les variables de `styles.css` ont changé : toutes les pages suivent automatiquement.
- **Lecteur aux couleurs de la piste** : la barre de lecture affiche la pochette zellige de la piste en cours. Un **halo flou** fait des trois couleurs de son carreau teinte le verre et déborde un peu autour, comme Apple Music avec les pochettes d'album. Le halo change en douceur (0,8 s) quand on change de piste.
- **Salam en darija** : « Découvrir » salue selon l'heure avec le prénom :
  - « Sbah l'khir » le matin ;
  - « Salam » l'après-midi ;
  - « Msa l'khir » le soir ;
  - « Tsbah 3la khir » la nuit.

  L'écriture arabe est affichée dessous (`lang="ar"`, `dir="rtl"` pour les lecteurs d'écran et le rendu).
- **Reflet d'émail** (directive `appShine`) : au survol d'une pochette de « Découvrir », une lumière suit le pointeur et le carreau s'incline vers lui (5° au maximum), comme une céramique qu'on tourne vers la fenêtre.
- **Pochette vivante** : pendant la lecture, la pochette de la piste en cours :
  - dans « Découvrir » et dans le lecteur, ses étoiles **respirent avec le volume** mesuré par les vu-mètres de la Mission 3 ;
  - elles **tournent doucement** ;
  - en pause, elles reviennent au repos.

**Choix techniques**

- `drawZellige(ctx, size, spec, scrim, pulse, spin)` : deux paramètres facultatifs. `pulse` (0 à 1) agrandit les pièces centrales jusqu'à +16 %, `spin` les fait tourner. Les grandes étoiles restent fixes : le motif reste lisible.
- `app-cover` reçoit `live` : la boucle `requestAnimationFrame` ne tourne **que si la pochette est vivante ET que la musique joue** (un `effect()` sur les deux signals), pour ne pas consommer de CPU. Le volume monte tout de suite et redescend doucement, comme les vu-mètres.
- `appShine` ne fait que calculer quatre variables CSS (`--mx`, `--my`, `--rx`, `--ry`) ; la lumière (`::after` en dégradé radial) et l'inclinaison (`perspective` + `rotateX/Y`) sont en CSS.
- `greetingFor(hour)` et `firstName(name)` sont des fonctions pures, testées heure par heure.

**Tests ajoutés**

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `greeting.spec.ts` | 9 heures limites (0 h, 4 h, 5 h, 11 h, 12 h, 17 h, 18 h, 22 h, 23 h) | la bonne salutation à chaque fois | ✅ conforme |
| | Écriture arabe | « صباح الخير », « مساء الخير » | ✅ conforme |
| | `firstName` | « Youssef Ben Ali » → « Youssef », vide si absent | ✅ conforme |
| `shine.directive.spec.ts` | Classe | `.shine` ajoutée | ✅ conforme |
| | Pointeur à 25 % / 25 % | `--mx: 25%`, `--my: 25%` | ✅ conforme |
| | Coin, hors de l'élément, sortie | inclinaison bornée à ±5°, position bornée à 100 %, retour à plat | ✅ conforme |
| `cover.spec.ts` | `tick()` | lit les vu-mètres et redessine | ✅ conforme |
| | Animation | arrêtée sans `live`, lancée avec `live` + lecture, arrêtée en pause | ✅ conforme |
| `audio-player.spec.ts` | Pochette et halo | `app-cover` dans la barre, halo avec les 3 couleurs du carreau | ✅ conforme |
| | Sans piste | pochette par défaut, pas de halo | ✅ conforme |
| | Préréglages | « Gnaoua » et « Chaâbi » présents | ✅ conforme |
| `discover-page.spec.ts` | Salutation | titre avec la salutation de l'heure et « , Youssef » ; arabe en `lang="ar"` | ✅ conforme |
| | Pochettes | seule la piste en cours est vivante ; reflet sur chaque pochette | ✅ conforme |

**Résultats** : `ng test` → 75 tests sur 75 réussis (54 précédents + 21 nouveaux). `ng build` → OK.

---

## Mission 8 — Écran « En lecture » à la lanterne

*(Faite avant les Missions 6 et 7 : après avoir vu la démo sur la page d'aperçu, je voulais la voir réagir à ma vraie musique.)*

**Objectif** : un écran plein écran pour écouter. La pochette zellige vivante est au centre, dans la lumière d'une **lanterne marocaine ajourée** qui projette des étoiles sur les murs et **pulse avec la musique**.

**Utilisation** : bouton « plein écran » (quatre coins) dans la barre du lecteur. On ferme avec la flèche en haut à gauche ou la touche **Échap**.

**Ce qui a été fait**

- **La lanterne** (`shared/utils/lantern.ts`) :
  - `lanternHoles()` calcule 7 anneaux de 6 + 4n étoiles, soit 154 trous de lumière. Plus on s'éloigne du centre, plus elles sont grandes et pâles, comme une vraie projection. Les anneaux sont étirés en largeur pour remplir un écran paysage et tournent doucement, un sur deux dans l'autre sens ;
  - `lanternIntensity()` borne la lumière entre 50 % et 100 % : jamais éteinte, jamais aveuglante ;
  - `drawLantern()` peint la pièce sombre, le halo chaud et les étoiles. Le mode `lighter` additionne les lumières là où elles se croisent.
- **L'écran** (`components/now-playing`) :
  - la grande pochette **vivante** (Mission 5 ter), le titre, la barre de progression (déplacement possible) et un gros bouton lecture / pause ;
  - le tout dans les mêmes signals que le lecteur : ouvrir ou fermer l'écran ne coupe pas la musique.
- **Synchronisation avec le son** : à chaque image (`requestAnimationFrame`), le volume des vu-mètres G/D allume la lanterne. La lumière monte d'un coup et retombe doucement. L'animation ne tourne que pendant la lecture ; en pause, la lanterne reste allumée, immobile.
- **Accessibilité** :
  - `role="dialog"`, `aria-modal="true"`, le focus va sur « Fermer » à l'ouverture, Échap ferme ;
  - la barre de progression est un vrai `input range` (clavier, lecteur d'écran) ;
  - l'animation d'ouverture est désactivée si l'utilisateur a demandé `prefers-reduced-motion`.
- **Thème** : l'écran est volontairement sombre dans les deux thèmes, puisque c'est une pièce éclairée par une lanterne.
- `formatTime` a été déplacé dans `audio-player/format-time.ts`, pour que l'écran l'utilise sans dépendance circulaire avec le lecteur. Il reste exporté par `audio-player.ts`.

**Tests ajoutés**

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `lantern.spec.ts` | Nombre de trous | 154 (7 anneaux de 6 + 4n) | ✅ conforme |
| | Éloignement | dernier anneau plus loin, étoiles plus grandes et plus pâles | ✅ conforme |
| | Rotation | anneau 1 : +0,5 rad ; anneau 2 : −0,5 rad | ✅ conforme |
| | `lanternIntensity` | 0 → 0,5 ; 1 → 1 ; valeurs hors bornes ramenées | ✅ conforme |
| | `drawLantern` | fond `#120d0a` sur tout l'écran, puis 154 étoiles | ✅ conforme |
| `now-playing.spec.ts` | Ouverture | `role="dialog"`, `aria-modal`, titre, grande pochette vivante | ✅ conforme |
| | Focus | sur « Fermer » | ✅ conforme |
| | Fermeture | Échap et bouton émettent `closed` | ✅ conforme |
| | Contrôles | lecture / pause → `engine.toggle()` ; barre → `engine.seek(42)` | ✅ conforme |
| | Animation | chaque image lit les vu-mètres | ✅ conforme |
| `audio-player.spec.ts` | Bouton plein écran | ouvre l'écran avec le bon titre ; Échap le referme | ✅ conforme |
| | Sans piste | bouton désactivé | ✅ conforme |

**Résultats** : `ng test` → 87 tests sur 87 réussis (75 précédents + 12 nouveaux). `ng build` → OK.

**Correction après essai : l'écran n'était pas fluide.** La démo de l'aperçu tournait dans un petit cadre de 260 px ; en plein écran Retina, la même lanterne fait environ 5 millions de pixels. À chaque image, le **flou lumineux (`shadowBlur`) était recalculé pour les 154 étoiles**, et c'est l'opération la plus coûteuse d'un canvas. En plus, les pochettes vivantes cachées sous l'écran continuaient de se redessiner. Trois corrections :
1. **Une image modèle** (`makeStarSprite`) : l'étoile et son halo sont dessinés une seule fois dans un petit canvas, puis recopiés 154 fois avec `drawImage`, presque gratuit. Il n'y a plus aucun flou recalculé pendant l'animation.
2. **Résolution réduite** (`lanternResolution`) : 1 pixel par point au lieu de 2 sur Retina, et 1 600 px au maximum. C'est de la lumière floue : l'agrandissement par le navigateur ne se voit pas, et il y a 4 à 8 fois moins de pixels à calculer.
3. **Signal `immersive`** dans le moteur audio : pendant que l'écran est ouvert, seules sa grande pochette et la lanterne s'animent ; les pochettes cachées dessous s'arrêtent.

Tests ajoutés : `lanternResolution` (1 600 px maximum) ; avec l'image modèle, 154 `drawImage` centrés sur les trous, zéro `fill` et zéro `shadowBlur` ; les pochettes cachées s'arrêtent et reprennent, la grande continue ; l'écran signale son ouverture et sa fermeture. `ng test` → 158 sur 158.

---

## Mission 6 — Outils de pratique

**Objectif** : que l'application serve à **travailler** un morceau, pas seulement à l'écouter. Pour un guitariste, il y a trois outils de base : répéter un passage en boucle, le ralentir sans fausser la tonalité, puis remonter progressivement à la vraie vitesse.

**Utilisation** : bouton « Pratique » (deux flèches en boucle) dans la barre du lecteur. Il ouvre un panneau, comme « Studio » ; un seul des deux panneaux est ouvert à la fois. Le bouton reste vert tant qu'une boucle ou une vitesse différente de 100 % est active.

**Ce qui a été fait**

- **Boucle A-B** :
  - « A » pose un repère au début du passage ; on laisse jouer, puis « B » à la fin ;
  - le passage tourne en boucle et un compteur de tours s'affiche ;
  - la boucle est **surlignée sur la forme d'onde**, avec un trait à A et à B. Le repère A seul est déjà visible pendant qu'on attend B ;
  - une phrase d'aide guide chaque étape (« Pose A… », « A posé à 0:42… », « Boucle 0:42 → 1:10 · 3 tours ») ;
  - une boucle de moins d'une seconde est refusée, avec un message clair. On peut poser A et B dans n'importe quel ordre.
- **Vitesse de 50 % à 125 %** (par pas de 5 %), avec un curseur et des raccourcis 50 / 75 / 90 / 100 %. **La tonalité ne change pas** (`preservesPitch`) : on peut jouer par-dessus sans se réaccorder.
- **Entraîneur de vitesse** (interrupteur « Accélérer à chaque tour ») : +5 % à chaque passage de la boucle, jusqu'à 100 %. C'est la méthode classique pour apprendre un solo : on part de 70 % et on finit à la vraie vitesse sans y penser.
- Une nouvelle piste efface la boucle mais **garde la vitesse** choisie.

**Choix techniques**

- **Fonctions pures** dans `shared/utils/practice.ts` :
  - `clampRate` : bornes et pas de 5 % ;
  - `makeLoop` : ordre des repères, durée minimale ;
  - `loopTarget` : faut-il revenir à A ?
  - `nextTrainerRate` : +5 %, plafonné à 100 % ;
  - `formatRate`.
- **Précision de la boucle** : l'événement `timeupdate` n'arrive qu'environ 4 fois par seconde, donc la boucle déborderait d'un quart de seconde. Le moteur vérifie plutôt la position à chaque image (`requestAnimationFrame`, environ 60 fois par seconde), seulement quand une boucle existe et que la musique joue. Si B est à la toute fin de la piste, l'événement `ended` relance aussi à A.
- **Vitesse** : `playbackRate` + `defaultPlaybackRate` (le navigateur remet `playbackRate` à la valeur par défaut à chaque changement de source), et `preservesPitch = true`.
- **Interrupteur** : une vraie case à cocher avec `role="switch"`, stylée comme sur iOS (accessible au clavier et aux lecteurs d'écran).

**Tests ajoutés**

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `practice.spec.ts` | `clampRate` | 0,8333 → 0,85 ; 0,2 → 0,5 ; 3 → 1,25 ; NaN → 1 | ✅ conforme |
| | `makeLoop` | ordre indifférent ; < 1 s → null ; début ≥ 0 | ✅ conforme |
| | `loopTarget` | à B ou après → A ; avant A → A ; dans la boucle → rien | ✅ conforme |
| | `nextTrainerRate` | 0,7 → 0,75 ; 0,95 → 1 ; plafonné à 1 | ✅ conforme |
| | `formatRate` | « 75 % » | ✅ conforme |
| `audio-engine.service.spec.ts` | `setRate(0.72)` | 0,7 ; `playbackRate`, `defaultPlaybackRate`, `preservesPitch` appliqués | ✅ conforme |
| | A à 0:42, B à 1:10 | boucle {42, 70}, retour à 42 | ✅ conforme |
| | B sans A, ou trop proche | refusé | ✅ conforme |
| | `checkLoop` | dans la boucle : rien ; à B : retour à A, 1 tour | ✅ conforme |
| | Entraîneur | 90 % → 95 % → 100 % → 100 % | ✅ conforme |
| | Nouvelle piste | boucle effacée, vitesse gardée | ✅ conforme |
| `audio-player.spec.ts` | Panneaux | Pratique ouvert, puis Studio : Pratique se ferme | ✅ conforme |
| | A puis B | moteur appelé ; aide « A posé à 0:42 » puis « Boucle 0:42 → 1:10 » | ✅ conforme |
| | B refusé | message « trop courte » | ✅ conforme |
| | Vitesse et entraîneur | bouton 75 % → `setRate(0.75)`, affichage « 75 % » ; interrupteur → entraîneur activé | ✅ conforme |

**Résultats** : `ng test` → 102 tests sur 102 réussis (87 précédents + 15 nouveaux). `ng build` → OK.

---

## Mission 7 — Jouer par-dessus : enregistrer sa prise avec un ampli virtuel

**Objectif** : le cœur du projet. On branche sa guitare (carte son) ou on l'approche d'un micro, on joue **par-dessus** une piste à travers un **ampli virtuel**, on enregistre, on réécoute, et on envoie la prise comme une nouvelle piste **liée au morceau d'origine**.

**Utilisation** : bouton micro dans la barre du lecteur, puis :
1. « Activer le micro » : le navigateur demande l'autorisation ;
2. choisir le son de l'ampli (Clean / Crunch / Disto), régler Drive et Tonalité, en regardant le vu-mètre « Guitare » ;
3. « Enregistrer » : la piste repart du repère A de la boucle (Mission 6) s'il y en a un, sinon du début. Le bouton devient « Arrêter » avec un chrono, et l'icône du lecteur passe au rouge ;
4. réécouter la prise, puis « Envoyer dans Mes pistes » ou « Recommencer ».

**Ce qui a été fait**

- **Simulateur d'ampli** (fonctions pures dans `shared/utils/amp.ts`) :
  - `distortionCurve(drive)` est la courbe de saturation, en « S », d'un `WaveShaperNode` : y = (1 + k)·x / (1 + k·|x|). Plus le drive monte, plus les crêtes sont écrasées ;
  - `toneFrequency(tone)` règle le filtre de tonalité, de 1,2 kHz (sourd) à 7 kHz (brillant), sur une échelle logarithmique ;
  - un « baffle » coupe sous 90 Hz et au-dessus de 5,5 kHz, comme un haut-parleur de guitare ;
  - `makeupGain(drive)` compense le volume : les trois sons ont à peu près le même niveau ;
  - trois réglages de départ : Clean, Crunch et Disto.
- **Enregistreur** (`RecorderService`) :
  - `getUserMedia` sans annulation d'écho, réduction de bruit ni gain automatique : ces traitements pensés pour la voix abîment le son d'une guitare ;
  - la guitare passe dans l'ampli ; on l'entend dans le casque (« M'entendre », désactivable pour éviter le larsen) ;
  - la sortie de l'ampli **et la musique** (sortie du moteur audio de la Mission 2) sont mélangées dans un `MediaStreamAudioDestinationNode`, que `MediaRecorder` enregistre. La prise contient donc tout le morceau joué ;
  - le format est le premier que le navigateur sait produire : Ogg (Firefox), MP4 (Safari) ou WebM (Chrome) ;
  - le micro est coupé proprement en quittant la page (`disable()` arrête les pistes du micro et débranche les nœuds).
- **Envoi de la prise** : titre automatique « Prise — Blues en La (19/11 14:05) ». La prise est **privée** par défaut, comme toute piste, et la liste « Mes pistes » se recharge.
- **Backend** :
  - le format **WebM** est accepté ; « ;codecs=opus » est retiré du type enregistré ;
  - nouveau champ facultatif **`basedOn`** relie la prise à la piste d'origine. Elle doit exister et être accessible (à moi ou publique), sinon 400 et le fichier reçu est supprimé ;
  - le nettoyage d'un upload refusé est regroupé dans une fonction `removeUpload()` ;
  - `API_CONTRACT.md` est mis à jour.

**Limites connues** :
- le micro passe par le navigateur, avec un peu de latence : sur une prise très rapide, la guitare peut être légèrement en retard sur la musique ;
- **il faut un casque**, sinon le micro capte aussi les haut-parleurs.

**Tests ajoutés**

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `amp.spec.ts` | `distortionCurve` | courbe en S symétrique de -1 à 1 ; drive 0 → son intact ; plus de drive → signal faible plus fort | ✅ conforme |
| | `toneFrequency` / `makeupGain` | 1 200 → 7 000 Hz, borné ; volume compensé | ✅ conforme |
| | Sons | Clean < Crunch < Disto | ✅ conforme |
| | `pickRecordingType`, `baseType`, `takeFileName`, `takeTitle` | Ogg puis MP4 puis WebM ; « audio/webm » ; « prise.webm » ; « Prise — Blues en La (19/11 14:05) » | ✅ conforme |
| `recorder.service.spec.ts` (faux micro, faux WebAudio, faux MediaRecorder) | Activation | micro sans traitements « téléphone », état « ready » | ✅ conforme |
| | Branchements | micro → drive → saturation → tonalité → baffle → volume ; volume et musique → mélange | ✅ conforme |
| | Micro refusé | état « error », message « refusé » | ✅ conforme |
| | Son Disto, retour coupé | bonne courbe ; retour casque à 0 | ✅ conforme |
| | Enregistrement | départ au repère A (42 s), musique lancée, format WebM ; à l'arrêt : prise `prise.webm`, type `audio/webm` | ✅ conforme |
| | `disable()` | micro coupé, état « idle », plus de prise | ✅ conforme |
| `track.service.spec.ts` | `upload(…, 'base1')` | `basedOn` envoyé seulement s'il est fourni | ✅ conforme |
| `audio-player.spec.ts` | Panneau | « Activer le micro » → `enable()` ; sons Clean / Crunch / Disto ; Enregistrer → Arrêter, icône rouge | ✅ conforme |
| | Envoi | POST avec `basedOn` et titre « Prise — … », page prévenue, message de succès | ✅ conforme |
| `backend/test/tracks-takes.test.js` | WebM avec codecs | 201, type « audio/webm » | ✅ conforme |
| | `basedOn` accessible | vérifié (à moi ou publique), enregistré, renvoyé | ✅ conforme |
| | `basedOn` invalide ou inaccessible | 400, aucun fichier laissé sur le disque | ✅ conforme |
| | Vidéo WebM | refusée | ✅ conforme |
| | Modèle | `basedOn` null par défaut, référence `Track` | ✅ conforme |

**Résultats** : `ng test` → 119 tests sur 119 réussis (102 précédents + 17 nouveaux). `npm test` (backend) → 25 sur 25. `ng build` → OK.

---

## Mission 9 — Social : amis, partage privé, activité, commentaires horodatés

**Objectif** : la partie « réseau social » demandée par le sujet. Un fichier privé peut être partagé avec des **amis** ; on invite, on ajoute et on retire des amis ; on voit leur **activité** ; on peut **arrêter un partage**. En plus, pensé pour des guitaristes : des **commentaires placés à un moment précis de la piste**.

**Ce qui a été fait — API** (`backend/src/social.js`, deux nouveaux modèles `Friendship` et `Comment`, `Track.sharedWith`) :
- **Amis** :
  - recherche par nom (l'email n'est jamais renvoyé) ;
  - invitation ; si l'autre m'avait déjà invité, l'invitation croisée vaut acceptation ;
  - acceptation, refus, annulation ;
  - retrait d'un ami, qui **arrête automatiquement les partages dans les deux sens**.
- **Partage privé** : `PUT /tracks/:id/shares` remplace la liste des amis destinataires (amis uniquement). Décocher un ami arrête le partage avec lui ; une liste vide arrête tout. `GET /tracks/shared` liste « Partagées avec moi », sans révéler les autres destinataires.
- **Règle d'accès unique** `accessFilter()` : le propriétaire, tout le monde si la piste est publique, ou un ami avec qui elle est partagée. Elle sert à l'audio, aux commentaires et au `basedOn` des prises.
- **Commentaires horodatés** : position en secondes et texte de 1 à 500 caractères, triés par position. Ils sont supprimables par leur auteur ou par le propriétaire de la piste.
- **Fil d'activité** `GET /feed`, du plus récent au plus ancien :
  - les nouvelles pistes de mes amis que je peux voir (publiques ou partagées avec moi) ;
  - leurs prises enregistrées par-dessus une piste ;
  - leurs commentaires sur mes pistes.
- `API_CONTRACT.md` documente les 11 routes, avec leurs erreurs.

**Ce qui a été fait — Angular**
- **Page « Amis »** (nouveau lien dans la barre latérale) :
  - recherche pendant la frappe, avec un bouton adapté à chaque cas : Inviter, Accepter, « Invitation envoyée » ou « Ami » ;
  - demandes reçues, avec Accepter et Refuser ;
  - **fil d'activité**, avec la pochette vivante de chaque piste (cliquer l'écoute) ;
  - **Mes amis** avec « Retirer » (une confirmation rappelle que les partages seront arrêtés), et les invitations envoyées avec « Annuler » ;
  - **Partagées avec moi**, en grille de pochettes zellige ;
  - les avatars sont l'initiale dans un petit arc marocain, comme sur le profil.
- **Partage depuis « Mes pistes »** : un bouton par piste ouvre une fenêtre avec mes amis à cocher. La ligne affiche une étiquette bleu Majorelle « Partagée · 2 », et une étiquette terracotta « Prise » pour les prises de la Mission 7.
- **Commentaires dans le lecteur** :
  - bouton bulle avec le nombre de commentaires ;
  - **un petit losange terracotta sur la forme d'onde** à chaque commentaire ;
  - un panneau liste les commentaires ; cliquer sur l'heure (« 1:32 ») amène la lecture à ce moment ;
  - on écrit le sien : la position est **notée au moment où l'on clique dans le champ**, et la musique peut continuer pendant qu'on écrit ;
  - « Supprimer » n'apparaît que sur ses propres commentaires.

**Bugs trouvés par les tests et corrigés**
- La position d'un commentaire était recalculée au premier caractère tapé, au lieu de garder celle notée en cliquant dans le champ.
- Les résultats de recherche d'amis ne s'affichaient pas. Le gabarit lisait `search.value`, qui n'est pas un signal : en mode zoneless, Angular ne savait pas qu'il fallait réafficher. Le texte recherché est désormais un signal `query`.

**Limite connue** : la logique de lecture est désormais présente dans trois pages (Mes pistes, Découvrir, Amis). Elle pourrait être regroupée dans un service de lecture global.

**Tests ajoutés — backend** (`backend/test/social.test.js`, Mongoose simulé)

| Groupe | Test | Attendu | Observé |
|---|---|---|---|
| Fonctions pures | `accessFilter`, `pairFilter` | propriétaire / publique / partagée ; relation dans les deux sens | ✅ conforme |
| | `validCommentText`, `validCommentTime` | texte nettoyé, 1 à 500 caractères ; position ≥ 0 et numérique | ✅ conforme |
| Amis | Recherche | 400 sous 2 caractères ; état « incoming » ; jamais d'email | ✅ conforme |
| | Inviter | soi-même 400, inconnu 404, déjà amis 409, déjà invité 409 | ✅ conforme |
| | Invitation croisée | acceptée (200) | ✅ conforme |
| | Nouvelle invitation | 201, demande de moi vers lui | ✅ conforme |
| | Accepter | seulement une demande reçue en attente | ✅ conforme |
| | Retirer un ami | 204, partages retirés dans les deux sens | ✅ conforme |
| | Refuser / rien à supprimer | 204 sans toucher aux pistes / 404 | ✅ conforme |
| Partage | Liste invalide / non-ami | 400, aucune écriture | ✅ conforme |
| | Partager avec un ami, puis `[]` | doublons retirés ; partage arrêté | ✅ conforme |
| | Partagées avec moi | filtre `sharedWith`, autres destinataires masqués | ✅ conforme |
| Commentaires | Invalides | 400 | ✅ conforme |
| | Piste inaccessible | 404 en lecture et en ajout | ✅ conforme |
| | Ajout | 201, texte nettoyé, auteur et position | ✅ conforme |
| | Lecture | triés par position | ✅ conforme |
| | Suppression | refusée à un tiers (404), permise à l'auteur (204) | ✅ conforme |
| Activité | Sans amis | `[]` | ✅ conforme |
| | Avec un ami | commentaire, prise et piste, du plus récent au plus ancien | ✅ conforme |

Deux tests existants ont été mis à jour : le filtre d'accès de l'audio et du `basedOn` inclut désormais `sharedWith`.

**Tests ajoutés — Angular**

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `social.service.spec.ts` | Routes | recherche nettoyée ; invite / accept / remove ; PUT des partages (`[]`) ; commentaires (position + texte) ; feed et shared paginé | ✅ conforme |
| `friends-page.spec.ts` | Ouverture | demandes reçues, amis, fil vide accueillant | ✅ conforme |
| | Recherche + Inviter | une requête après 300 ms ; POST `{ userId }` ; état « Invitation envoyée » | ✅ conforme |
| | Accepter / Retirer | bonnes routes ; confirmation avant de retirer | ✅ conforme |
| | Fil | phrase adaptée à chaque type (prise, partage, publication, commentaire « à 1:32 ») | ✅ conforme |
| | Partagées avec moi | clic → audio chargé, lecteur affiché | ✅ conforme |
| `tracks-page.spec.ts` | Partager | ami coché → PUT `['u2']`, badge « Partagée · 1 » | ✅ conforme |
| | Arrêter | ami décoché → PUT `[]` | ✅ conforme |
| `audio-player.spec.ts` | Chargement | commentaires de la piste, bulle « 2 » | ✅ conforme |
| | Heure cliquée | `engine.seek(92)` | ✅ conforme |
| | Écrire pendant la lecture | position notée au clic dans le champ (30 s), pas au moment de l'envoi (45 s) ; liste retriée | ✅ conforme |
| | Supprimer | seulement sur mon commentaire | ✅ conforme |

**Résultats** : `ng test` → 136 tests sur 136 réussis (119 précédents + 17 nouveaux). Backend `npm test` → 48 sur 48. `ng build` → OK, sans avertissement.

---

## Mission 10 (bonus) — Accordeur et métronome

**Objectif** : les deux outils qu'un guitariste ouvre avant de jouer. Ils sont regroupés dans une page « Outils » (nouveau lien dans la barre latérale).

**Accordeur**
- On active le micro et on joue une corde à vide. L'accordeur affiche :
  - la note (« La ») et son octave ;
  - l'écart en centièmes avec le conseil : « +16 c · trop haut, détends » ou « trop bas, tends » ;
  - la fréquence ;
  - une **aiguille** sur un cadran, avec une zone verte à ±5 centièmes (« Juste ») ;
  - la corde la plus proche, surlignée parmi les 6 (Mi La Ré Sol Si Mi).
- **Détection par autocorrélation** (`shared/utils/pitch.ts`) :
  - on compare le son avec lui-même décalé ; le décalage où il se superpose le mieux est la période, et fréquence = échantillonnage / période ;
  - on prend le premier pic à au moins 90 % du maximum, pour ne pas confondre une note avec son octave grave ;
  - une **interpolation parabolique** autour du pic donne une précision meilleure qu'un échantillon ;
  - le silence et le bruit sont ignorés.
- La note est calculée dans la gamme tempérée avec La = 440 Hz. L'aiguille est lissée tant que la note ne change pas.

**Métronome**
- Tempo de 40 à 240 BPM, avec boutons −/+, curseur et **tap tempo** (on tape au rythme d'un morceau). Mesures à 2, 3, 4 ou 6 temps. Le premier temps est accentué : clic plus aigu et point terracotta.
- **Précision** : `setInterval` peut avoir des dizaines de millisecondes de retard. On utilise donc la technique du « lookahead » : toutes les 25 ms, on **programme à l'avance** sur l'horloge WebAudio (précise à l'échantillon) les clics des 100 prochaines ms (`scheduleBeats`, fonction pure). Les points lumineux s'allument au moment exact du clic.
- Chaque clic est un oscillateur très court avec une enveloppe de volume (`exponentialRampToValueAtTime`), sans fichier son.

**Bug trouvé par les tests et corrigé** : le lissage de l'aiguille comparait la nouvelle note avec elle-même au lieu de la note précédente. Une corde 16 centièmes trop haute s'affichait donc « Juste ».

**Tests ajoutés**

| Fichier | Test | Attendu | Observé |
|---|---|---|---|
| `pitch.spec.ts` | Les 6 cordes, signaux de synthèse avec harmoniques | fréquence trouvée à moins de 0,5 % | ✅ conforme |
| | Silence, bruit | pas de note | ✅ conforme |
| | `noteFromFrequency` | 440 Hz → La4 juste ; 446 Hz → La +23 c ; 82,41 → Mi2 ; 261,63 → Do4 | ✅ conforme |
| | `nearestString`, `inTune` | 112 Hz → La ; ±5 c = juste | ✅ conforme |
| `metronome.spec.ts` | `clampBpm`, `beatDuration` | 40 à 240 ; 120 BPM → 0,5 s | ✅ conforme |
| | `scheduleBeats` | seulement les clics des 100 prochaines ms ; rien de plus 25 ms après | ✅ conforme |
| | Mesure à 3 temps | numéros 0, 1, 2, 0, 1, 2 | ✅ conforme |
| | `tapTempo` | 500 ms entre les tapes → 120 BPM ; pause > 2 s : on recommence | ✅ conforme |
| `tools-page.spec.ts` | Métronome | 1ᵉʳ clic à 1 600 Hz programmé à l'avance, puis 1 000 Hz ; points synchronisés ; Stop : plus aucun clic | ✅ conforme |
| | Tempo | +1 BPM ; mesure à 3 temps → 3 points ; tap toutes les 600 ms → 100 BPM | ✅ conforme |
| | Accordeur | La à 111 Hz → « La », « trop haut », corde La surlignée ; micro coupé à l'arrêt | ✅ conforme |
| | Micro refusé | message « refusé » | ✅ conforme |

**Résultats** : `ng test` → 154 tests sur 154 réussis (136 précédents + 18 nouveaux). `ng build` → OK.

---

## Ajouts après les missions : musiques libres et fond adapté au morceau

### Bibliothèque « Musique libre »

**Objectif** : que « Découvrir » ne soit pas vide en démo, avec des morceaux marocains, maghrébins et afro sur lesquels jouer.

**Règle** : uniquement des morceaux **sous licence libre**, avec leur crédit. Télécharger des morceaux protégés pour les republier serait illégal.

**Sources**
- **Wikimedia Commons**, choisi parce que chaque fichier y a une licence vérifiable par l'API :
  - **aïta « Baidaouiya »**, enregistrée à Casablanca en 1929 et chantée par Chikha Aïcha El Hertitia (domaine public) ;
  - « Matensah » du groupe marocain Estrellas (CC BY-SA 4.0). Le WAV d'origine fait 49 Mo : il a été converti en AAC avec `afconvert` (macOS) pour passer sous la limite de 25 Mo.
- **Kevin MacLeod (incompetech.com), CC BY 4.0** : 10 instrus. Elles ont été choisies en filtrant le catalogue officiel (`pieces.json`) sur les genres « World » et « African » :
  - orientales : Desert City, Ibn Al-Noor, Return of the Mummy (qanun, tar), Tabuk, Old Road, Lord of the Land ;
  - afro : Kumasi Groove, Tafi Maradi (instru), Allada, Accralate.

**Import** : `backend/scripts/seed-free-music.mjs` lit `backend/scripts/free-music.json` (fichier, titre, auteur, style, licence, source). Il passe **par l'API normale**, avec les mêmes validations qu'un utilisateur :
1. il se connecte au compte « Musique libre », ou le crée la première fois ;
2. il envoie chaque fichier ;
3. il rend la piste publique.

Le script est rejouable sans créer de doublons. Le mot de passe vient de la variable d'environnement `SEED_PASSWORD`, jamais du code. Les 12 pistes ont été publiées.

**Crédits** : les licences CC BY et BY-SA demandent de citer l'auteur, la source et la licence de façon visible. Une section repliable « Crédits musicaux » a donc été ajoutée en bas de « Découvrir », avec des liens vers la licence et la source, ainsi qu'un fichier `CREDITS.md` à la racine du dépôt.

### Écran « En lecture » aux couleurs du morceau

La lanterne était toujours ambrée sur fond brun. Elle prend maintenant **les couleurs de la pochette zellige** du morceau (`lanternThemeFor(palette)`) :
- **la pièce** a la couleur de fond du carreau, assombrie à 12 % ; elle teinte aussi l'arrière-plan de l'écran ;
- **deux lueurs**, en haut à gauche et en bas à droite, reprennent les deux autres couleurs du carreau, comme Apple Music avec les pochettes d'album ;
- **les étoiles de lumière** mélangent la couleur principale du carreau avec une lumière chaude : une lanterne reste une flamme, jamais une lumière froide.

L'image modèle de l'étoile n'est redessinée que lorsque le morceau change (`computed`) : la fluidité est conservée. Sans morceau, la lanterne ambrée d'origine reste utilisée.

**Tests ajoutés** :
- `hexToRgb` et `mix` ;
- `lanternThemeFor` sur une palette Majorelle : pièce `rgb(4, 8, 24)`, lumière teintée, lueurs safran et vert de Fès ;
- six morceaux donnent des ambiances différentes ;
- `drawLantern` peint la pièce à la couleur du thème, puis les 2 lueurs et le halo ;
- l'écran prend la couleur du morceau et en change quand le morceau change ;
- les crédits s'affichent dans Découvrir (Kevin MacLeod, CC BY 4.0, aïta, lien vers la licence).

`ng test` → **164 sur 164**. `ng build` → OK.

### La musique ne se coupe plus en changeant de page

**Problème constaté** : en lançant un morceau dans « Mes pistes » puis en allant dans « Découvrir », la musique s'arrêtait.

**Cause** : chaque page (Mes pistes, Découvrir, Amis) avait **son propre lecteur** dans son gabarit. Changer de page détruisait la page, lecteur compris, et le lecteur arrêtait le moteur audio en disparaissant (`ngOnDestroy`). La logique de lecture était aussi recopiée trois fois (limite notée en Mission 9).

**Correction** :
- un **`PlaybackService`** partagé : piste en cours, URL locale du fichier, chargement, erreur, `play()` (la même piste une seconde fois = pause / reprise), `isPlaying()`, `stopIf()` et `stop()` ;
- **un seul lecteur**, placé dans le cadre de l'application (`app.html`, à côté de la barre latérale), qui ne disparaît pas quand on change de page ;
- les pages ne font plus que demander « joue cette piste » ; les trois copies de la logique de lecture ont été supprimées ;
- une réponse de téléchargement arrivée trop tard (si l'on a cliqué sur une autre piste entre-temps) est ignorée ;
- la déconnexion ferme le lecteur ; une prise envoyée depuis le lecteur recharge « Mes pistes » via `playback.trackAdded`.

**Tests** :
- `playback.service.spec.ts` : téléchargement avec le JWT, pause / reprise sans retéléchargement, réponse tardive ignorée, message 404, `stopIf` ;
- `app.spec.ts` : **après un changement de page, le lecteur est le même élément du DOM et le moteur n'a jamais été arrêté** ; la déconnexion ferme le lecteur ;
- les tests des pages ont été adaptés : elles délèguent la lecture au service.

`ng test` → **171 sur 171**. `ng build` → OK.

### Table de DJ marocaine (page « Table »)

**Idée** : une table de mixage pour jouer des rythmes et des sons d'instruments marocains, seule ou **par-dessus le morceau en cours**.

**Les sons sont synthétisés**, pas téléchargés (`shared/utils/moroccan-synth.ts`) : aucun fichier, aucun problème de droits. Chaque instrument est une petite recette WebAudio :
- **darbouka** : « doum » (une sinusoïde dont la hauteur chute très vite), « tek » (aigu et un claquement), « ka » (bruit filtré étouffé) ;
- **bendir** : une peau grave, plus un grésillement pour le timbre, la corde tendue sous la peau ;
- **qraqeb** : castagnettes en métal des Gnaoua, en bruit très aigu, avec un pad « roulement » de trois chocs (« ta-ka-tak ») ;
- **tbel** (frappé de mains) et **taarija** (petit tambour) ;
- **guembri** (Ré, Fa, Sol, La : la basse pentatonique gnaoua) et **oud** : cordes pincées avec l'**algorithme de Karplus-Strong**. Une mémoire de bruit relue en boucle avec une moyenne glissante : les aigus s'éteignent avant les graves, comme sur une vraie corde ;
- **ghaïta** : dent de scie passée dans un filtre « nasal », avec un vibrato ;
- **youyou** (zaghrouta) : voix aiguë dont la hauteur oscille 11 fois par seconde.

**Ce qu'on peut faire**
- **16 pads** (4 × 4) colorés par famille : terracotta pour les peaux, safran pour le métal et les mains, vert de Fès pour le guembri, Majorelle pour les mélodies. On les joue à la souris, au doigt (`pointerdown`, sans délai) ou au **clavier** (1-4, A-R, Q-F, W-V). Les touches sont lues par **position physique** (`event.code`) : ça marche en AZERTY comme en QWERTY.
- **Séquenceur** avec 4 rythmes traditionnels prêts :
  - **Gnaoua** en 12 pas, ternaire comme les qraqeb ;
  - **Chaâbi**, **Maqsum** et **Malfuf** en 16 pas.

  On coche et décoche les cases, on règle le tempo (60 à 180 BPM), la colonne jouée s'allume, et **Espace** lance ou arrête. La programmation est aussi précise que le métronome : les pas sont programmés à l'avance sur l'horloge WebAudio.
- **Effets** :
  - **filtre DJ** sur un seul bouton : à gauche passe-bas, au centre neutre, à droite passe-haut ;
  - **écho** calé sur le tempo (croche pointée) ;
  - **réverbe « Riad »**, une convolution avec une réponse impulsionnelle générée : du bruit qui s'éteint, comme l'écho d'une cour carrelée.
- **Crossfader** entre le morceau du lecteur et la table, en courbe de puissance constante (71 % / 71 % au centre, pas de creux de volume). En quittant la page, le lecteur retrouve son volume.

**Bug trouvé par les tests** : une touche envoyée directement au document avait pour cible un objet sans `closest()`, ce qui provoquait une erreur. La vérification « l'utilisateur écrit-il dans un champ ? » est maintenant robuste. Les curseurs (volume, filtre…) ne bloquent plus les touches des pads.

**Tests ajoutés** (`moroccan-synth.spec.ts`, `rhythms.spec.ts`, `dj-page.spec.ts`) :
- Karplus-Strong : bonne durée, reproductible, la corde s'éteint, période ≈ note ;
- réverbe : s'éteint et est stéréo ;
- filtre DJ : passe-bas, neutre ou passe-haut selon la position ;
- crossfader : puissance constante ;
- **chacun des 16 instruments se joue à l'heure demandée**, et le roulement de qraqeb fait 3 chocs (1 s ; 1,07 s ; 1,12 s) ;
- chaque rythme a des lignes valides ; le Gnaoua est en 12 pas ;
- programmation des pas qui boucle sur la mesure ; 16 touches distinctes ;
- page : pads et couleurs, frappe immédiate et éclair, clavier (et rien dans un champ texte), chargement d'un rythme, cases, lecture programmée et arrêt avec Espace, crossfader et volume rendu, filtre.

`ng test` → **233 sur 233**. `ng build` → OK.

---

## M-Design Dar Sout — nouvelle identité

Mise en œuvre de la fiche `DESIGN_DAR_SOUT.md` (choix validés le 22 novembre 2026), étape par étape, un commit par étape, tests verts à chaque fois.

| Étape | Ce qui a été fait | Tests |
|---|---|---|
| 1. Palette P1 et apparence | Palette « Remparts de Marrakech » (brique sur neutres chauds) en clair et en sombre, le vert disparaît ; anciens noms de variables dérivés des nouveaux jetons ; `ThemeService` (Auto / Clair / Sombre, suit le système en direct, mémorisé dans `localStorage`) ; script anti-flash dans `index.html` ; contrôle segmenté en arche dans Profil > Apparence ; les canvas du lecteur se redessinent au changement de thème | +8 (241) |
| 2. Nom, polices, logo | « Guitar Practice Cloud » devient **Dar Sout** (دار الصوت, « Ta musique a une maison. ») ; polices Instrument Sans + Aref Ruqaa ; logo **Bab Agnaou** (deux arches et trois barres d'égaliseur) en composant `logo-mark` (plein / teinté / animé), présentation horizontale `lockup` (normale dans la barre latérale, inversée sur brique à la connexion et à l'inscription) ; le chargement devient le logo animé (barres sur le spectre de la musique, sinon respiration) ; favicon SVG + PNG 16 / 32 px et `apple-touch-icon` 180 px | +5 (246) |
| 3. Pochettes C2b | Fonction pure `cover-tiles.ts` : titre → FNV-1a → mulberry32 → fond chaux ou manganèse, 3 émaux du nuancier (brique, safran, cobalt de Fès, turquoise, vert de Fès, miel, aubergine, rose de M'Gouna), 16 carreaux à quart de cercle orienté ; variante à joints ; même titre = même pochette partout (listes, Découvrir, Amis, lecteur) ; le halo du lecteur prend les 3 émaux ; la pochette vivante respire avec le volume | +8 (254) |
| 4. Tempo | API : champ `bpm` (40 à 220, `null` par défaut) dans `Track`, route `PATCH /api/tracks/:id/bpm` réservée au propriétaire, documentée dans `API_CONTRACT.md` ; Angular : fonction pure `detectBpm` (enveloppe d'énergie à 100 images/s + autocorrélation, a priori autour de 100 BPM), `TempoService` qui calcule le tempo après l'upload ou à la première lecture (depuis le fichier déjà téléchargé) et l'enregistre si la piste est à moi. Essai sur les 12 musiques libres : de 67 à 145 BPM, 2 à 5 ms de calcul par piste | +10 Angular (264), +4 backend (52) |
| 5. Écran En lecture | La lanterne laisse la place au fond **F3 « Selon le tempo »** (`backdrop.ts`) : dunes sous 90 BPM, trois anneaux de **qalam** à partir de 90 BPM (forme d'onde, rotation d'un tour en 16 battements, épaisseur de calame, couleurs opaques pré-mélangées) ; vitesse = tempo, respiration = basses (analyseur dédié, fftSize 512), couleurs = les 3 émaux de la pochette avec transition d'environ 1,5 s ; état pré-alloué, canvas limité à 2× la densité, image fixe si `prefers-reduced-motion`. Pochette découpée en **arche** avec ombre portée ; ouverture par une arche qui grandit depuis le lecteur (masque animé, 0,8 s). Tempo affiché sous le titre. Les anciens modules `lantern.ts` et `cover-art.ts` (et leurs 19 tests) sont supprimés | +13, −19 (258) |
| 6. Salutation et micro-interactions | Salutation selon l'heure : « Sbah lkhir » avant 12 h, « Azul » (ⴰⵣⵓⵍ, en tifinagh) de 12 h à 18 h, « Msa lkhir » ensuite. **M1** : l'icône lecture se transforme en pause (deux chemins de 4 points, transition de `d`). **M2** : bouton « J'aime » (étoile khatam qui se remplit avec rebond + 8 losanges), mémorisé dans le navigateur (enregistré dans le compte depuis la mission « Architecture de l'information »). **M3** : reflet `soft-light` qui suit le pointeur et inclinaison ±7° sur les pochettes. **M4** : les curseurs volume, égaliseur et balance ont un bouton en étoile qui tourne avec la valeur (input natif conservé). **M5** : interrupteur public / privé à poignée en arche, `role="switch"`. Tous respectent `prefers-reduced-motion` | +8 (266) |
| 7. Relecture | Toutes les pages revues en clair et en sombre (captures automatiques) : texture d'enduit sans raccords visibles (`stitchTiles`), curseurs natifs à la couleur d'accent (`accent-color`, plus de bleu du navigateur sur Table et Outils), segment d'apparence lisible en sombre | 266 Angular, 52 backend |
| 8. Fidélité au cahier | Fond En lecture recalé sur les fonctions `frame`, `backdrop`, `qalam` et `dunes` de `dar-sout-v2.html` : ordre, couleurs, opacités et sens des anneaux, trait 70 % sur les anneaux extérieurs, décalage de l'onde par anneau, centre à 43 %, dunes et halo aux formules du cahier, respiration non bornée, pas de temps limité à 0,05 s, fond synthétique au tempo quand la musique est en pause. Vérifié en mesurant les deux rendus sur le même fichier audio : respiration moyenne 0,45 (cahier) contre 0,47 (app), maximum 3,1 des deux côtés | 267 Angular |

**Bilan Dar Sout** : nouvelle identité complète (nom, logo, palette, polices, pochettes, écran En lecture, micro-interactions) sans changer de stack ni ajouter de bibliothèque. Toutes les nouvelles fonctions pures sont testées (thème, logo, pochettes, tempo, fond, khatam, salutation). Reste à faire plus tard : Studio Record (I1) et page Amis en halqa (I2).

## Mission « Architecture de l'information » — la maison et ses pièces

Le cahier de design v3 (`docs/design/dar-sout-v3.html`) part d'un constat : l'app avait un onglet par exigence du TP (Mes pistes, Découvrir, Amis, Outils, Table, Profil), c'est-à-dire le découpage du sujet, pas celui d'un musicien. Choix validés le 22 novembre 2026 : **A1 « Les pièces de la maison »** (Accueil, Bibliothèque, Studio, Halqa, recherche en haut, profil sur l'avatar), **H1 « Reprendre et découvrir »** pour l'accueil, et **X1 « Comptes de démo »**. Les routes API existantes ne changent pas : seuls l'emplacement et le nom des écrans changent. Un commit par étape, tests verts à chaque fois.

| Étape | Ce qui a été fait | Tests |
|---|---|---|
| 1. « J'aime » dans le compte | Collection `Like` (`userId`, `trackId`, date ; index unique sur le couple, donc pas de doublon) et quatre routes nouvelles : `GET /api/likes` (pistes aimées encore accessibles, triées par date du « J'aime »), `GET /api/likes/ids`, `PUT` et `DELETE /api/tracks/:id/like` (idempotentes), documentées dans `API_CONTRACT.md` ; supprimer une piste retire ses « J'aime ». Angular : `LikeService` relit les « J'aime » à la connexion, met l'étoile à jour tout de suite puis appelle l'API, et revient en arrière si l'API refuse ; les « J'aime » gardés dans le navigateur par l'ancienne version sont envoyés au compte une seule fois | +8 Angular (274), +8 backend (60) |
| 2. Comptes de démo (X1) | Script `npm run seed:demo` (`backend/scripts/seed-demo-friends.mjs`) : trois amis, **Sanaa, Amine et Karim**, amis de demo@example.com et entre eux ; 9 pistes (publiques, partagées avec demo, une prise d'Amine sur une instru de Sanaa), une prise « Ma voix sur Taliouine » dans le compte démo pour « Mes prises », 6 commentaires horodatés, 3 « J'aime ». Dates étalées sur 5 jours, d'où un fil d'activité crédible. L'audio est **calculé par le script** (boucles WAV : « doum » sur chaque temps, nappe, darbouka ou qraqeb et guembri), donc aucun problème de droits, avec des tempos de 68 à 140 BPM pour voir les dunes et le qalam. Rejouable : il retire d'abord ce qu'il avait créé. Le mot de passe des trois comptes vient de `DEMO_FRIENDS_PASSWORD`, jamais du code. Le plan est vérifié par une fonction pure (`checkPlan`), qui a trouvé une vraie erreur : la prise de démo était privée, ses commentateurs ne pouvaient pas la lire | +11 backend (71) |
| 3. Cadre A1 | Sept onglets deviennent **quatre pièces** : Accueil, Bibliothèque (Mes pistes, Aimées, Partagées avec moi, Mes prises), Studio (Record, Outils, Table), Halqa (Tes gens, Activité). Données de navigation dans une fonction pure (`shared/navigation.ts`) partagée par la barre latérale, la barre d'onglets du téléphone et les onglets de chaque pièce (`SectionComponent`, onglet actif en petite arche). Recherche toujours en haut, ⌘K ou Ctrl+K pour y aller (sur téléphone, ouvre la page Recherche). Profil et déconnexion sur l'**avatar** (menu fermé par Échap ou un clic ailleurs). Sur téléphone : petite barre en haut et **barre d'onglets en bas** (Accueil, Biblio, Studio, Halqa, Chercher), le lecteur se pose au-dessus. Routes en français, chargées à la demande (`loadComponent`), protégées par `canActivateChild` ; les anciens chemins (`/tracks`, `/discover`, `/friends`, `/tools`, `/table`, `/profile`) redirigent vers les nouveaux. Bug trouvé grâce aux routes imbriquées : `index.html` n'avait pas de `<base href="/">`, donc un F5 sur `/bibliotheque/aimees` donnait une page blanche | +19 (293) |
| 4. Bibliothèque | Quatre sous-pages : **Mes pistes** (upload, visibilité, menu « Partager » qui sert aussi à arrêter un partage), **Aimées** (GET /api/likes, une piste « désaimée » disparaît tout de suite), **Partagées avec moi** (déplacée depuis la page Amis : c'est une piste qu'on possède en écoute, elle a sa place dans la Bibliothèque) et **Mes prises** (mes pistes avec `basedOn`, avec le titre de la piste d'origine). Grille de pochettes commune (`TrackGridComponent` : lecture, pause, étoile) et fonctions pures `takesWithOrigin`, `stillLiked`, `appendUnique`. Pas de nouvelle route API : « Mes prises » relit mes pistes et filtre dans le navigateur | +11 (304) |
| 5. Halqa | La page Amis est découpée : **Tes gens** (chercher et inviter quelqu'un, accepter ou refuser une demande, retirer quelqu'un de sa halqa, ce qui arrête les partages) et **Activité** (le fil des amis, 50 activités groupées par jour : « Aujourd'hui », « Hier », puis la date ; clic sur une pochette = écouter). Liste d'activités commune (`FeedListComponent`, réutilisée par l'Accueil) et fonctions pures `describeFeed`, `dayLabel`, `groupByDay` ; les textes ne parlent plus seulement de « guitaristes » | +4 (308) |
| 6. Studio | Outils et Table deviennent des onglets du **Studio**, à côté de **Record** (version simple en attendant le cahier du vrai studio I1) : la page rassemble les instrus (mes pistes, les pistes publiques et celles partagées avec moi, sans les prises, tempo connu d'abord, fonction pure `pickInstrus`) ; « Poser ma voix » lance l'instru dans le lecteur unique et ouvre son panneau « Enregistrer » de la Mission 7 (`PlaybackService.record` + signal `recordPending` lu par le lecteur). La prise envoyée est annoncée « dans ta Bibliothèque, onglet Mes prises ». Si une des trois sources est en panne, les autres restent affichées. La page provisoire des étapes 3 à 5 est supprimée | +8 (316) |
| 7. Recherche unique | Une seule page `/recherche` (barre du haut, ⌘K, onglet « Chercher » sur téléphone) remplace les recherches de Découvrir et de la page Amis. **Champ vide** : « Récemment ajouté », toutes les pistes publiques des plus récentes aux plus anciennes avec leur nombre et « Afficher plus » (exigence « fichiers récemment ajoutés », visible dès l'ouverture). **Avec un texte** : trois groupes, « Dans ta bibliothèque » (mes pistes et celles partagées avec moi, cherchées dans le navigateur sans accents ni majuscules : « fes » trouve « Nuit à Fès »), « Pistes publiques » (`GET /api/tracks/public?q=`, sans répéter mes pistes) et « Gens » (`GET /api/users/search`, avec « Inviter » ou « Accepter » sur place). Le texte est dans l'adresse (`/recherche?q=fes`), une nouvelle recherche annule la précédente (`switchMap`). Fonctions pures `normalizeText`, `matchesQuery`, `searchMine`, `relationLabel`. Limite connue : la recherche publique du serveur (route inchangée) tient encore compte des accents | +10 (326) |
| 8. Accueil H1 « Reprendre et découvrir » | La page qui s'ouvre après la connexion (à la place de Mes pistes) : salutation selon l'heure, grande carte **Reprendre** (dernière piste et position, enregistrées par `PlaybackService` toutes les 5 s et à chaque pause, une clé par compte ; le bouton relance la piste et rejoint la position dès qu'elle est chargée, ou repart du début si la position dépasse la vraie fin), rangée **Récemment ajouté** (exigence du TP ; « Tout voir » ouvre la Recherche au champ vide, toutes les pistes publiques des plus récentes aux plus anciennes), puis deux colonnes **De ta halqa** (3 activités, lien vers Activité) et **Instrus pour poser ta voix** (bouton micro = Studio Record). Les crédits des musiques libres (Creative Commons) y passent. Fonctions pures `parseResume`, `shouldSave`, `resumePosition`, `resumeLine`. La page Découvrir est supprimée (ses 10 tests aussi : la recherche et les pistes récentes sont testées dans Recherche et Accueil) | +15, −10 (331) |
| 9. Rapport | Bilan mis à jour : tableau « demande du sujet → où la trouver », chiffres, captures d'écran du TP4 dans `screenshots/tp4/` | — |

## Rendu — téléchargement des fichiers

En relisant le sujet avant le rendu, un point du prototype n'était plus visible : le **download** de fichiers. L'API envoyait bien le fichier (`GET /api/tracks/:id/audio`), mais l'interface ne permettait que de l'écouter. Le lecteur a maintenant un bouton **Télécharger** (flèche vers le bas, à côté de l'écran « En lecture »).

- Pas de nouvel appel au serveur : la piste est déjà dans le navigateur sous forme d'URL de blob (chargée avec le jeton JWT, ce qu'un simple lien `<a href="/api/...">` ne pourrait pas faire). Un lien `<a download>` temporaire est créé, cliqué puis retiré.
- Fonction pure `downloadName(titre, type)` (`shared/utils/download.ts`) : le nom du fichier est le titre de la piste sans les caractères interdits par Windows ou macOS (`/ \ : * ? " < > |`), sans point au début (fichier caché), limité à 100 caractères, « piste » s'il ne reste rien, suivi de l'extension du type audio (`audio/mpeg` → `.mp3`, `audio/webm;codecs=opus` → `.webm`…).
- Le bouton est désactivé tant qu'aucune piste n'est chargée, et pendant la préparation (pas de double téléchargement).

Tests : +11 (342) — 9 sur `downloadName` et `saveBlobUrl`, 2 sur le bouton du lecteur (nom et extension du fichier, bouton désactivé sans piste).

## Après une démo à moi-même : larsen, studio et halqa

Avant le rendu, j'ai repris l'appli comme si je la montrais à quelqu'un, et plusieurs choses n'allaient pas.

**1. Le studio « criait ».** En posant ma voix sans casque, j'avais un larsen : un écho qui monte jusqu'à saturer. La cause : le micro était renvoyé directement dans les haut-parleurs (retour activé par défaut), il passait par l'ampli guitare (distorsion), et l'annulation d'écho du navigateur était coupée (c'est utile pour une guitare branchée, pas pour une voix). Correction : un mode **Voix** par défaut (micro propre, annulation d'écho gardée), le retour casque **coupé par défaut**, et l'ampli guitare devient une option qu'on choisit soi-même. Les réglages du micro sont calculés par une fonction pure (`micConstraints`), testée.

**2. Le Record ne ressemblait pas à un studio.** Mon idée de départ, c'était de faire comme un rappeur sur FL Studio : je prends une instru, j'enregistre ma voix par-dessus, et après je travaille ma voix (effets sur toute la prise ou seulement sur un passage). L'ancienne version enregistrait le mélange instru + guitare d'un coup, sans retouche possible. J'ai donc fait une vraie **session studio** (`/studio/record/:id`) :

- décompte de 4 temps au tempo de l'instru, puis l'instru part et **seul le micro est enregistré** ;
- la prise s'affiche en **deuxième piste sous l'instru**, avec sa forme d'onde, et une tête de lecture commune (clic = se déplacer) ;
- la voix est **calée automatiquement** : on mesure le décalage entre le lancement du micro et celui de l'instru, plus la latence de sortie du son. Un curseur permet d'ajuster à la main (± 500 ms) ;
- **effets** : réverb « Riad », écho calé sur le tempo (une croche), voix radio, ampli guitare (coupé par défaut), avec des préréglages en un clic ; volume de chaque piste et panoramique ;
- en **glissant** sur la piste voix, on sélectionne un passage, et on choisit d'appliquer les effets à toute la voix ou seulement à la sélection. Techniquement, la voix passe par deux branches (sèche et avec effets) dont on change le dosage aux bons moments (`setTargetAtTime`, fondu de 20 ms pour éviter un clic) ;
- **mix final** : le même graphe WebAudio est rejoué dans un `OfflineAudioContext` (plus rapide que le temps réel), puis encodé en WAV (encodeur écrit à la main, 44 octets d'en-tête puis les échantillons 16 bits). Le format est choisi pour passer sous la limite de 25 Mo de l'API (stéréo, sinon mono, sinon 22 kHz). Le mix part dans **Mes prises** (lié à l'instru par `basedOn`, donc sans nouvelle route) ou se télécharge.

Pour tester sans micro, j'ai utilisé le faux micro de Chrome (`--use-fake-device-for-media-stream`) : prise, sélection, effets et envoi ont marché de bout en bout (la prise de test a été supprimée ensuite).

**3. On ne comprenait pas la Halqa.** En la montrant, la question était « c'est quoi l'intérêt ? ». La page Tes gens explique maintenant le principe : un texte court (la halqa, c'est le cercle autour des musiciens sur la place Jemaa el-Fna ; ici, ce sont les seuls à pouvoir écouter tes pistes privées), trois étapes (inviter, partager, voir l'activité), et un **cercle** avec moi au centre et mes amis autour (une couleur d'émail par personne). Sous chaque ami, ce qu'il m'a partagé et sa dernière activité (« 1 piste partagée avec toi · actif le 22 nov. »), calculés à partir des routes existantes.

**4. Petites retouches.** Sur l'Accueil, le titre était écrit deux fois (sur la pochette et dessous) : je l'ai retiré de la pochette, et la rangée a un fondu sur le bord droit pour montrer qu'elle défile. Outils et Table ont une phrase qui dit à quoi ils servent (accordeur avant une prise, métronome pour s'entraîner en rythme, Table = boîte à rythmes marocaine).

| | Tests ajoutés |
|---|---|
| Larsen (mode Voix, `micConstraints`) | +3 |
| Halqa (`circleSeats`, `personColor`, `friendStats`, `statsLine`, page) | +5 |
| Studio v2 (`studio-mix.ts` : sélection, plan des effets, calage, format d'export, encodage WAV ; page de session) | +13 |

## Dernière passe « directeur artistique »

Une fois que tout marchait, je me suis demandé ce dont le jury se souviendrait après cinq minutes de démo. Réponse honnête : pas grand-chose de « marocain » pendant l'enregistrement, qui est pourtant le moment le plus montré. Donc cinq retouches, toutes petites mais visibles.

**1. Le décompte à la darbouka.** Avant, c'était quatre bips de métronome. Maintenant c'est « doum – tek – tek – doum », joué avec les instruments synthétisés de la Table (`playInstrument`, donc toujours aucun fichier son). À l'écran, une étoile khatam tourne à chaque temps autour du chiffre, avec le mot du coup en dessous, et le dernier temps affiche « Yallah ».

**2. Une piste percus dans la session.** C'était la réponse à « la Table, on s'en sert quand ? ». Entre l'instru et la voix, il y a maintenant une troisième piste où on choisit un rythme de la Table (Gnaoua, Chaâbi, Maqsum, Malfuf). Il est joué **au tempo de l'instru**, avec un volume et un calage pour tomber sur le premier temps. Les percus s'entendent pendant la prise (dans le casque, pas dans l'enregistrement) et sont mixées dans le WAV final. Le calcul des coups est une fonction pure (`percHits` : rythme, tempo, début, fin, décalage → liste des coups), et le même code sert à l'écoute et à l'export. Pour pouvoir couper les coups déjà programmés quand on met pause, ils passent tous par un nœud qu'on débranche.

**3. Des transitions entre les pages.** J'ai activé `withViewTransitions()` du routeur Angular. Le contenu fait un fondu en montant légèrement, alors que la barre latérale et le lecteur ne bougent pas (ils sont hors du `view-transition-name: page`). Quand on clique sur « Poser ma voix », la pochette de l'instru « vole » jusqu'à celle de la session : les deux portent le même nom de transition, donné au clic (`morphFrom`). Si l'utilisateur a demandé à réduire les animations, la transition est sautée.

**4. L'affiche de la prise.** Dans la session, « Créer l'affiche (.png) » dessine dans un canvas une affiche de concert (1080 × 1350) : le zellige de la pochette qui se fond dans la nuit, « Dar Sout · دار الصوت », le titre, « par Youssef », l'onde de la voix aux couleurs de la pochette, puis le tempo, les percus et l'effet. Rien n'est envoyé au serveur, l'image est téléchargée directement. Les parties testables sont à part : le découpage du titre en lignes (avec « … » si c'est trop long), la ligne du bas et le regroupement de l'onde en barres plus épaisses.

**5. Un peu de darija et des listes vides moins tristes.** « Marhba bik ! » sur la connexion (et le tutoiement partout, l'ancien texte vouvoyait encore), « Mazal walou… » (« toujours rien ») sur les listes vides avec une petite lanterne qui se balance, « Walou… » quand la recherche ne trouve rien, « Mabrouk ! » quand une prise est enregistrée. J'ai essayé de ne pas en mettre partout, juste là où ça fait sourire.

| | Tests ajoutés |
|---|---|
| Décompte et percus (`COUNT_IN`, `percHits`, `barPercent`, page de session) | +4 |
| Transitions (`morphFrom`, réduction des animations) | +2 |
| Affiche (`wrapLines`, `posterFooter`, `coarseWave`) | +4 |

## Bilan

### Ce que demande le sujet, et où le trouver

| Demande du sujet | Où dans l'application | Mission |
|---|---|---|
| Gestion des utilisateurs | Connexion, Inscription, Profil (menu de l'avatar) | prototype, M-Design |
| Upload de fichiers + données de formulaire | Bibliothèque › Mes pistes (« Importer une piste » : titre + fichier, barre de progression) ; Studio › Record (le mix de la session est envoyé avec `basedOn`) | prototype, M7, Studio v2 |
| Download de fichiers | Bouton « Télécharger » du lecteur | Rendu |
| Fichier public, recherché et trouvé par tout le monde | Interrupteur « Publique » dans Mes pistes ; Recherche › « Pistes publiques » | M4, étape 7 |
| « Fichiers récemment ajoutés » | Accueil › « Récemment ajouté » ; Recherche avec le champ vide | étapes 7 et 8 |
| Fichier privé partagé avec des amis | Mes pistes › bouton « Partager » ; chez l'ami : Bibliothèque › Partagées avec moi | M9, étape 4 |
| Stopper un partage | Même menu « Partager » (décocher l'ami) ; retirer un ami arrête aussi ses partages | M9 |
| Inviter / ajouter / supprimer des amis | Halqa › Tes gens (le principe expliqué en haut ; chercher, inviter, accepter, refuser, retirer) ; aussi depuis la Recherche › « Gens » | M9, étape 5 |
| Voir l'activité des amis | Halqa › Activité (groupée par jour) ; Accueil › « De ta halqa » | M9, étapes 5 et 8 |
| « Search files » | Recherche unique (barre du haut, ⌘K) : ma bibliothèque, pistes publiques, gens | étape 7 |
| Discussion avec l'IA : fonctionnalités, interfaces, implémentation, découpage | Sections 1 à 4 de ce rapport ; cahiers de design dans `docs/design/` | — |
| Tests unitaires pour chaque nouveauté | Une ligne « Tests » par mission dans ce rapport ; tableau ci-dessous | toutes |
| Rapport `REPORT.md` | ce fichier | — |

En plus du sujet (partie « orientée musique ») : lecteur studio WebAudio (égaliseur, balance, forme d'onde, vu-mètres, spectre), boucle A-B et ralenti, prise par-dessus une piste avec ampli virtuel, commentaires horodatés, « J'aime », accordeur, métronome, Table de DJ marocaine, écran « En lecture » selon le tempo, thème clair / sombre.

### Chiffres

| | Début du TP4 (fin du TP3) | Fin du mini-projet |
|---|---|---|
| Pages | Connexion, Inscription, Mes pistes, Profil | 4 pièces : **Accueil**, **Bibliothèque** (Mes pistes, Aimées, Partagées avec moi, Mes prises), **Studio** (Record, Outils, Table), **Halqa** (Tes gens, Activité), plus Recherche, Profil, écran « En lecture » |
| Routes API | 8 | **27** (dont `/api/health`), documentées dans `API_CONTRACT.md` |
| Tests Angular | 21 | **373** (62 fichiers), tous verts |
| Tests backend | 2 | **71**, tous verts |

Commandes : `npm test` dans `frontend-starter/` et dans `backend/`.

### Captures d'écran (`screenshots/tp4/`)

| | |
|---|---|
| ![Accueil](screenshots/tp4/01-accueil.png) Accueil | ![Accueil sombre](screenshots/tp4/10-accueil-sombre.png) Accueil en sombre |
| ![Récemment ajouté](screenshots/tp4/02-recherche-recents.png) Recherche, champ vide : récemment ajouté | ![Recherche](screenshots/tp4/03-recherche-fes.png) Recherche « fes » |
| ![Mes pistes](screenshots/tp4/04-mes-pistes.png) Mes pistes (upload, public, partage) | ![Lecteur](screenshots/tp4/12-lecteur-telecharger.png) Lecteur avec « Télécharger » |
| ![Partagées](screenshots/tp4/05-partagees.png) Partagées avec moi | ![Aimées](screenshots/tp4/11-aimees-sombre.png) Aimées, en sombre |
| ![Tes gens](screenshots/tp4/06-halqa-gens.png) Halqa › Tes gens | ![Activité](screenshots/tp4/07-halqa-activite.png) Halqa › Activité |
| ![Record](screenshots/tp4/08-studio-record.png) Studio › Record : choisir une instru | ![Session](screenshots/tp4/13-studio-session.png) Session studio : instru, percus Chaâbi, voix avec réverb « Riad » |
| ![Table](screenshots/tp4/09-studio-table.png) Studio › Table | ![Halqa sur téléphone](screenshots/tp4/14-halqa-telephone.png) Halqa sur téléphone |
| ![Décompte](screenshots/tp4/16-decompte-darbouka.png) Décompte à la darbouka | ![Affiche](screenshots/tp4/15-affiche-prise.png) Affiche d'une prise (PNG) |

**Ce que l'application permet maintenant** : écouter avec un vrai lecteur studio (égaliseur, balance, forme d'onde, vu-mètres, spectre), **travailler** un morceau (boucle A-B, ralenti sans changer la tonalité, entraîneur de vitesse), **poser sa voix** sur une instru dans un petit studio (décompte à la darbouka, percus marocaines au tempo, effets sur toute la voix ou un passage, mix enregistré ou téléchargé, affiche à partager), **partager** (public, ou privé avec des amis, avec arrêt du partage), **commenter** à un moment précis d'une piste, suivre l'**activité** de ses amis, **télécharger** ses fichiers, **s'accorder** et jouer au **métronome**. Le tout avec une identité marocaine, « Dar Sout » : pochettes zellige uniques, tons sable tadelakt, logo Bab Agnaou, écran « En lecture » en dunes ou qalam selon le tempo, salutation en darija.

**Ce que je retiens de l'usage de l'assistant**
- Faire **valider les choix de design sur une page d'aperçu** avant de toucher au code a évité de partir dans la mauvaise direction (les logos ont été refusés, le zellige et le tadelakt validés).
- Les **tests ont trouvé de vrais bugs** que je n'aurais pas vus en essayant à la main : la position d'un commentaire, la recherche d'amis qui ne s'affichait pas (mode zoneless), l'aiguille de l'accordeur.
- Garder les calculs dans des **fonctions pures** (pochettes, boucle, ampli, lanterne, accordeur, métronome) les rend faciles à tester sans navigateur.

**Pistes d'amélioration** :
- dans le studio : plusieurs prises (doubler sa voix), couper / déplacer un passage, et un auto-tune ;
- notifier les nouvelles demandes d'amis en temps réel (WebSocket) ;
- rendre la recherche publique du serveur insensible aux accents (aujourd'hui seule la recherche dans ma bibliothèque l'est) ;
- un fond WebGL qui réagit à la musique sur l'écran « En lecture ».

