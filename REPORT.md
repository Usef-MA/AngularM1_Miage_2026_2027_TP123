# Mini-projet — Guitar Practice Cloud « Studio »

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

**Écarté volontairement** : la partie réseau social (amis, invitations, activité). Elle demande beaucoup de backend (relations entre utilisateurs, invitations, droits de partage) ; seul sur le projet, j'ai préféré des fonctionnalités terminées et testées plutôt qu'un grand périmètre à moitié fait.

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
- **Forme d'onde** : le Blob déjà téléchargé est décodé une fois (`decodeAudioData`), puis réduit à quelques centaines de valeurs de crête, dessinées dans un `<canvas>`.
- **Animations** (vu-mètres, spectre) : une boucle `requestAnimationFrame` lit les analyseurs et dessine dans des `<canvas>` ; elle s'arrête quand la piste est en pause pour ne pas consommer de CPU.
- **Public / privé** : un champ `visibility` (`private` | `public`) ajouté au modèle `Track` du backend, une route pour le modifier et une route de recherche des pistes publiques. Chaque changement de route est documenté dans `API_CONTRACT.md`.
- **État** : Signals partout, comme dans les TP précédents.
- **Design** : toutes les couleurs sont des variables CSS définies une seule fois dans `styles.css` ; aucune couleur en dur dans les composants. Le thème sombre ne fait que redéfinir ces variables dans `@media (prefers-color-scheme: dark)`.

## 4. Découpage en missions

| Mission | Contenu | État |
|---|---|---|
| M1 | Identité visuelle et refonte de toutes les pages | ✅ terminée |
| M2 | Moteur audio + lecteur studio (lecture, balance, égaliseur) | à faire |
| M3 | Visualisations : forme d'onde cliquable, vu-mètres, spectre | à faire |
| M4 | Backend : visibilité des pistes + recherche des pistes publiques | à faire |
| M5 | Page « Découvrir » + interrupteur public / privé | à faire |
| M6 | *(bonus)* Effets audio | à faire |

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
