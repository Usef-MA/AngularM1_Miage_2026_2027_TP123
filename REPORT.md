# Dar Sout (دار الصوت) — rapport du mini-projet

Youssef Bouroudane, M1 MIAGE, Technologies Web 2026-2027. Projet fait seul, avec Claude Code comme assistant.

Vidéo de démonstration : https://drive.google.com/file/d/1ayCoA76o63pODz7c54ih92FwkccRr4_4/view?usp=sharing

Dar Sout veut dire « la maison du son ». C'est une application web pour écouter, travailler, enregistrer et partager de la musique, avec une identité marocaine. Elle part du prototype des TP1 à TP3 (comptes, upload, lecture et suppression de pistes audio) et garde la même base technique : Angular 22 côté navigateur, Express 5 et MongoDB Atlas côté serveur.

Le sujet demandait de discuter avec l'assistant des fonctionnalités, des interfaces, de l'implémentation et du découpage, puis d'ajouter des tests et de tout raconter ici. Le rapport suit cet ordre. La partie 5 raconte le travail dans l'ordre où je l'ai fait, avec les erreurs et les retours en arrière, parce que le projet a beaucoup changé en route.

---

## Où trouver chaque demande du sujet

| Demande du sujet | Où la voir dans l'application |
|---|---|
| Gestion des utilisateurs | Connexion, inscription, Profil (menu de l'avatar) |
| Upload de fichiers avec des données de formulaire | Bibliothèque › Mes pistes, « Importer une piste » (titre + fichier, barre de progression) ; le mix du studio est aussi envoyé comme une piste |
| Download de fichiers | Bouton « Télécharger » du lecteur ; « Télécharger le mix » dans le studio |
| Fichier public, recherché et trouvé par tout le monde | Interrupteur « Publique » dans Mes pistes, puis Recherche › Pistes publiques |
| Fichiers récemment ajoutés | Accueil › Récemment ajouté, et la Recherche quand le champ est vide |
| Fichier privé partagé avec des amis | Mes pistes › bouton Partager ; chez l'ami : Bibliothèque › Partagées avec moi |
| Arrêter un partage | Même fenêtre Partager (décocher l'ami) ; retirer un ami arrête aussi ses partages |
| Inviter, ajouter, supprimer des amis | Halqa › Tes gens, et Recherche › Gens |
| Voir l'activité des amis | Halqa › Activité, et Accueil › De ta halqa |
| Search files | Une seule recherche (barre du haut, ⌘K ou Ctrl+K) : ma bibliothèque, les pistes publiques et les gens |
| Lecteur audio avec la WebAudio API | Lecteur du bas : forme d'onde, vu-mètres stéréo, spectre, égaliseur, balance ; effets dans le studio et la Table |
| Discussion avec l'IA avant de coder | Parties 1 à 4 ; les cahiers de design sont dans `docs/design/` |
| Tests unitaires et rapport | Partie 6 ; ce fichier |

---

## 1. Ce que je voulais faire

Le prototype était déjà orienté musique (des « backing tracks » de guitare), et le sujet propose une application musicale. J'ai donc choisi cette piste, avec en plus le partage entre utilisateurs.

Au départ, la liste était modeste :

- un lecteur « studio » : forme d'onde cliquable, vu-mètres gauche et droite, balance, égaliseur 3 bandes, spectre animé ;
- des pistes privées par défaut qu'on peut rendre publiques, une page pour découvrir les pistes des autres et une recherche par titre.

J'avais d'abord écarté le réseau social (amis, invitations, activité), parce qu'il demande beaucoup de backend et que je préférais des fonctionnalités finies et testées. Après la cinquième mission, j'avais de l'avance et une idée plus précise de ce que je voulais : un vrai studio de répétition, où on ne fait pas qu'écouter. Le social est revenu (mission 9), puis les outils pour travailler un morceau, l'enregistrement par-dessus une piste et l'accordeur.

La dernière grosse évolution est venue en préparant le rendu : en montrant l'appli comme si j'étais devant le jury, je me suis rendu compte que l'enregistrement ne ressemblait pas à ce qu'un rappeur ou un chanteur attend. J'ai donc refait le Studio comme un petit logiciel de musique (partie 5.10).

## 2. Les interfaces

J'ai demandé à l'assistant de me montrer plusieurs directions sur une page d'aperçu avant de toucher au code. C'est ce qui a le mieux marché pendant tout le projet : je voyais le rendu, je choisissais, puis seulement on l'intégrait. Plusieurs idées ont été refusées à ce stade (trois logos, un thème « ampli de nuit » trop chargé, un tapis berbère).

L'interface finale est organisée comme une maison avec quatre pièces, ce qui colle au nom :

| Pièce | Ce qu'on y trouve |
|---|---|
| **Accueil** | Le ciel de la médina à l'heure qu'il est, une salutation en darija ou en amazigh, l'instru du moment, la dernière piste à reprendre, les pistes récentes, l'activité des amis |
| **Bibliothèque** | Mes pistes (upload, public / privé, partage, renommer), Aimées, Partagées avec moi, Mes prises |
| **Studio** | Record (la session d'enregistrement), Outils (accordeur, métronome), Table (boîte à rythmes marocaine) |
| **Halqa** | Tes gens (amis et invitations) et Activité |

La recherche est toujours en haut. Le profil et la déconnexion sont sur l'avatar. Sur téléphone, la barre latérale devient une barre d'onglets en bas. Le lecteur est unique et reste en bas de l'écran quand on change de page, ce qui veut dire que la musique ne se coupe jamais.

Pour l'identité, j'ai voulu mettre mes origines marocaines dans les détails sans que ça devienne un décor :

- pochettes en carreaux de zellige, calculées à partir du titre (pas d'image stockée) ;
- palette « remparts de Marrakech » (brique, safran, cobalt de Fès…) en thème clair et sombre ;
- logo inspiré de Bab Agnaou, la porte de Marrakech, avec trois barres d'égaliseur ;
- en haut de l'Accueil et derrière la connexion, un ciel qui suit l'heure réelle au-dessus de la silhouette de Marrakech (Koutoubia, coupoles, palmiers) ;
- des mots de darija là où ça fait sourire : « Marhba bik », « Mazal walou… » sur une liste vide, « Mabrouk ! » quand une prise est enregistrée, « Yallah » à la fin du décompte.

## 3. Choix techniques

**Angular.** Composants autonomes, signals pour tout l'état, `inject()`, nouvelle syntaxe de contrôle (`@if`, `@for`), application sans zone.js. Les pages sont chargées à la demande et protégées par un garde de route. Le seul ajout de bibliothèque est Angular Material, pour la petite notification en bas de l'écran demandée au TP3.

**Le son.** Tout passe par la WebAudio API, sans bibliothèque audio :

```
<audio> → source → graves → médiums → aigus → balance → volume → haut-parleurs
                                                          ├→ vu-mètre gauche / droite
                                                          └→ analyseur (spectre)
```

J'ai gardé l'élément `<audio>` du TP3 parce que le chargement authentifié (fichier téléchargé avec le jeton, puis URL locale) marchait déjà ; la WebAudio API se branche dessus. Pour le studio, c'est un autre contexte audio, avec un `OfflineAudioContext` pour calculer le mix final plus vite que le temps réel.

**Les calculs à part.** Tout ce qui se calcule (forme d'onde, niveaux en décibels, pochettes, détection du tempo, de la note, rythmes, effets, couleurs du ciel…) est écrit en fonctions pures dans `shared/utils/`. On peut les tester sans navigateur, et les composants ne font plus que de l'affichage. C'est le choix qui m'a fait gagner le plus de temps.

**Le serveur.** Express 5 et Mongoose, comme dans les TP. Chaque nouvelle route est documentée dans `API_CONTRACT.md` (28 routes, contre 8 au début du TP4). Quelques règles suivies partout :

- une seule règle d'accès à une piste : le propriétaire, tout le monde si elle est publique, ou un ami avec qui elle est partagée ;
- une piste qu'on n'a pas le droit de voir répond 404 et pas 403, pour qu'on ne puisse pas deviner qu'elle existe ;
- les identifiants sont vérifiés avant d'interroger MongoDB, et le texte des recherches est échappé (sinon « (solo » plante la requête et « .* » renvoie tout) ;
- les mots de passe des comptes de démo viennent de variables d'environnement, jamais du code.

**Le design.** Toutes les couleurs sont des variables CSS déclarées une seule fois dans `styles.css`. Le thème sombre et le choix Auto / Clair / Sombre du profil ne font que changer ces variables. Les animations sont coupées si le système demande de réduire les animations.

**La musique de démo.** Uniquement des morceaux libres de droits avec leur crédit (Wikimedia Commons, Kevin MacLeod en CC BY), ou des sons fabriqués par le code. Les instruments de la Table, les comptes de démo et le décompte du studio sont synthétisés. Les crédits sont dans `CREDITS.md` et en bas de l'Accueil.

## 4. Le découpage

J'ai travaillé par missions, avec un commit par étape et les tests verts à chaque fois. L'ordre n'est pas celui prévu au départ : j'ai fait l'écran « En lecture » (M8) avant les outils (M6) parce que je voulais le voir réagir à ma musique.

| Mission | Contenu |
|---|---|
| M1 | Nouvelle interface pour toutes les pages, thème clair et sombre |
| M2 | Moteur audio et lecteur : égaliseur, balance, préréglages |
| M3 | Forme d'onde cliquable, vu-mètres, spectre |
| M4 | API : pistes publiques, recherche |
| M5 | Interrupteur public / privé, page de découverte, pochettes générées |
| M5 bis et ter | Première identité marocaine (zellige, tons sable, pochette qui respire) |
| M8 | Écran « En lecture » en plein écran |
| M6 | Outils de pratique : boucle A-B, ralenti, entraîneur de vitesse |
| M7 | Jouer par-dessus une piste avec un ampli virtuel et envoyer sa prise |
| M9 | Amis, partage privé et arrêt du partage, activité, commentaires horodatés |
| M10 | Accordeur et métronome |
| Ajouts | Musique libre, lecteur unique, Table de DJ marocaine |
| Dar Sout | Nouvelle identité complète : nom, logo, palette, polices, pochettes, fond selon le tempo |
| Architecture | Les quatre pièces, « J'aime » dans le compte, recherche unique, Accueil, comptes de démo |
| Rendu | Téléchargement, Studio v2, Halqa expliquée, renommer une piste, ciel de la médina |

---

## 5. Le travail, dans l'ordre

### 5.1 Le lecteur studio (M1 à M3)

J'ai commencé par l'interface, avant d'ajouter quoi que ce soit, pour avoir une base propre. La première version (fond noir, ambre) a été abandonnée parce qu'elle faisait trop « effet de style ». La deuxième suivait les principes d'Apple Music : le contenu d'abord, de l'espace, peu de bordures.

Le lecteur a ensuite été séparé en deux :

- `AudioEngineService` s'occupe du son et expose son état en signals (lecture, position, volume, égaliseur…) ;
- `AudioPlayerComponent` ne fait qu'afficher et transmettre les clics.

Quelques points qui m'ont appris des choses :

- un élément `<audio>` ne peut être branché qu'à une seule source WebAudio, donc la chaîne est créée une seule fois pour toute l'application ;
- pour la forme d'onde, on garde la puissance moyenne de chaque tranche et pas le pic : la musique actuelle est mixée si fort que les pics touchent tous le maximum, et on verrait un rectangle ;
- les vu-mètres sont en décibels, parce que l'oreille entend le volume de façon logarithmique, et le spectre est sur une échelle logarithmique pour que les graves ne tiennent pas dans deux barres ;
- la boucle d'animation ne tourne que pendant la lecture, pour ne pas consommer de processeur en pause ;
- sur la forme d'onde, un curseur invisible est posé par-dessus le dessin pour qu'on puisse se déplacer au clavier et que les lecteurs d'écran l'annoncent.

Les préréglages d'égaliseur sont pensés pour un musicien : « Jouer par-dessus » creuse les médiums pour laisser la place à sa propre guitare, et « Gnaoua » et « Chaâbi » sont arrivés avec l'identité marocaine.

### 5.2 Public, privé et recherche (M4, M5, puis la recherche unique)

Côté serveur, un booléen `isPublic` (faux par défaut) a été ajouté aux pistes, avec une route pour le changer et une route qui liste les pistes publiques avec une recherche par titre. J'avais d'abord pensé à un champ texte « visibility », mais avec deux états un booléen est plus simple à valider.

Côté Angular, l'interrupteur de Mes pistes ne change d'état qu'une fois que le serveur a répondu, pour que l'affichage soit toujours vrai. La recherche attend 300 ms de pause dans la frappe avant d'interroger le serveur, et une nouvelle recherche annule la précédente : une réponse lente pour « b » ne peut pas écraser celle de « blues ».

Plus tard, il y avait trois recherches différentes dans l'appli. Je les ai remplacées par une seule page :

- champ vide : les pistes publiques les plus récentes, c'est la partie « récemment ajouté » du sujet ;
- avec un texte : trois groupes, ma bibliothèque (cherchée dans le navigateur, sans tenir compte des accents : « fes » trouve « Nuit à Fès »), les pistes publiques et les gens.

### 5.3 Travailler un morceau (M6 et M10)

Pour un musicien, il y a trois outils de base : répéter un passage, le ralentir et remonter peu à peu à la vraie vitesse. Le lecteur a donc :

- une **boucle A-B**, surlignée sur la forme d'onde ;
- une **vitesse** de 50 à 125 % qui ne change pas la note (`preservesPitch`) ;
- un **entraîneur** qui ajoute 5 % à chaque tour de boucle jusqu'à 100 %.

L'événement `timeupdate` du navigateur n'arrive que quatre fois par seconde, donc la boucle débordait d'un quart de seconde. Elle est maintenant vérifiée à chaque image.

L'**accordeur** trouve la note jouée au micro par autocorrélation : on compare le son avec lui-même décalé, et le décalage où il se superpose le mieux donne la période. Le **métronome** programme ses clics à l'avance sur l'horloge audio, parce que `setInterval` peut avoir des dizaines de millisecondes de retard. Un test a trouvé un vrai bug dans l'accordeur : le lissage de l'aiguille comparait la note avec elle-même, et une corde trop haute s'affichait « Juste ».

### 5.4 Jouer par-dessus une piste (M7)

On joue par-dessus une piste à travers un **ampli virtuel** (Clean, Crunch, Disto), on enregistre, on réécoute et on envoie la prise. Elle devient une piste privée reliée au morceau d'origine par un champ `basedOn`. L'ampli est une courbe de saturation (`WaveShaperNode`), un filtre de tonalité et un filtre « baffle » qui imite un haut-parleur de guitare. Côté serveur, le format WebM est accepté et `basedOn` doit pointer vers une piste accessible, sinon le fichier reçu est supprimé.

Ce panneau existe toujours dans le lecteur, pour jouer de la guitare sur n'importe quelle piste. Pour poser sa voix sur une instru, le Studio v2 (5.10) l'a remplacé.

### 5.5 L'écran « En lecture » (M8, refait ensuite)

Un écran plein écran pour écouter, avec la grande pochette au centre. La première version était une lanterne ajourée qui projetait 154 étoiles et pulsait avec la musique. Elle était belle dans l'aperçu mais saccadait en plein écran : le flou de chaque étoile était recalculé à chaque image, sur 5 millions de pixels. On l'a corrigée en dessinant l'étoile une seule fois puis en la recopiant, et en baissant la résolution de cette lumière floue.

Avec l'identité Dar Sout, la lanterne a laissé la place à un fond qui dépend du tempo du morceau : des dunes sous 90 BPM, des anneaux de calligraphie (qalam) au-dessus. Il respire avec les basses et prend les couleurs de la pochette. Le tempo est détecté par l'application elle-même après l'upload, puis enregistré sur la piste.

### 5.6 Les amis : la Halqa (M9)

C'est la partie réseau social du sujet. Côté serveur, deux nouveaux modèles (`Friendship`, `Comment`) et une liste `sharedWith` sur les pistes :

- chercher quelqu'un par son nom (l'email n'est jamais renvoyé), inviter, accepter, refuser, annuler ;
- si l'autre m'avait déjà invité, mon invitation vaut acceptation ;
- retirer un ami arrête les partages dans les deux sens ;
- partager une piste remplace la liste des amis destinataires, et une liste vide arrête tout partage ;
- le fil d'activité rassemble les nouvelles pistes, les prises et les commentaires de mes amis.

Pour les musiciens, j'ai ajouté des **commentaires placés à un moment précis** de la piste : un petit losange sur la forme d'onde, et un clic sur « 1:32 » y emmène la lecture.

Deux bugs trouvés par les tests :

- la position d'un commentaire était recalculée au premier caractère tapé ;
- les résultats de recherche d'amis ne s'affichaient pas, parce que le gabarit lisait une valeur qui n'était pas un signal, et sans zone.js Angular ne savait pas qu'il fallait réafficher.

La page s'appelait d'abord « Amis ». En montrant l'appli, personne ne comprenait l'intérêt de la « Halqa ». J'ai donc ajouté en haut une explication : la halqa, c'est le cercle des gens autour des musiciens sur la place Jemaa el-Fna, et ici ce sont les seuls à pouvoir écouter tes pistes privées. Il y a aussi trois étapes et un cercle avec moi au centre et mes amis autour.

### 5.7 L'identité Dar Sout

Après les premières missions, l'interface « à la Apple Music » était propre mais générique, et le nom « Guitar Practice Cloud » ne me ressemblait pas. Avec l'assistant, on a écrit une fiche de design (`DESIGN_DAR_SOUT.md`), validée choix par choix sur des aperçus, puis appliquée en huit étapes :

- le nom, les polices (Instrument Sans et Aref Ruqaa pour l'arabe) et le logo Bab Agnaou ;
- la palette, avec un vrai choix Auto / Clair / Sombre ;
- les nouvelles pochettes en carreaux à quart de cercle : le titre est haché, ce qui donne une graine pour un générateur pseudo-aléatoire, et le même titre donne la même pochette partout sans rien stocker ;
- de petites animations : l'icône lecture qui devient pause, l'étoile « J'aime » qui se remplit, le reflet sur les pochettes, l'interrupteur en forme d'arche.

À la fin, j'ai refait une relecture complète en clair et en sombre à partir de captures d'écran automatiques. Les anciens modules remplacés (lanterne, anciennes pochettes) ont été supprimés avec leurs tests plutôt que laissés de côté.

### 5.8 Les pièces de la maison

L'application avait fini avec un onglet par exigence du TP (Mes pistes, Découvrir, Amis, Outils, Table, Profil). C'était le découpage du sujet, pas celui de quelqu'un qui fait de la musique. On l'a réorganisée en quatre pièces (partie 2). Les routes de l'API n'ont pas changé : seuls les écrans ont bougé, et les anciennes adresses redirigent vers les nouvelles.

En même temps :

- les « J'aime », gardés jusque-là dans le navigateur, sont enregistrés dans le compte ;
- l'Accueil propose de reprendre la dernière piste là où on s'était arrêté ;
- un script crée trois amis de démo (Sanaa, Amine, Karim) avec des pistes, des partages, des commentaires et une activité étalée sur cinq jours. Leur audio est fabriqué par le script.

Un bug a été trouvé grâce aux nouvelles routes imbriquées : sans `<base href="/">` dans `index.html`, recharger la page sur `/bibliotheque/aimees` donnait une page blanche.

### 5.9 La Table de DJ marocaine

Une boîte à rythmes avec 16 pads d'instruments marocains, tous synthétisés :

- la darbouka (doum, tek, ka), le bendir, les qraqeb des Gnaoua et le tbel ;
- le guembri et l'oud en cordes pincées (algorithme de Karplus-Strong) ;
- la ghaïta et un youyou.

On joue à la souris, au doigt ou au clavier (les touches sont lues par position physique, donc ça marche en AZERTY et en QWERTY). Un séquenceur propose quatre rythmes : Gnaoua, Chaâbi, Maqsum et Malfuf. Il y a aussi un filtre DJ, un écho, une réverbération « Riad » et un crossfader avec le morceau du lecteur.

### 5.10 Le Studio v2 : poser sa voix sur une instru

C'est la partie que j'ai le plus retravaillée avant le rendu. En essayant de poser ma voix sans casque, j'avais un larsen, un écho qui montait jusqu'à saturer. Il y avait trois causes en même temps :

- le micro était renvoyé dans les haut-parleurs par défaut ;
- il passait par l'ampli guitare, donc avec de la distorsion ;
- l'annulation d'écho du navigateur était coupée (utile pour une guitare, pas pour une voix).

Le mode Voix est maintenant celui par défaut, avec l'annulation d'écho, et on ne s'entend dans le casque que si on le demande.

Surtout, l'enregistrement ne ressemblait pas à ce que fait un rappeur dans FL Studio : prendre une instru, enregistrer seulement sa voix, puis la travailler. Studio › Record ouvre donc maintenant une **session** :

1. un décompte de quatre temps joué à la darbouka (« doum – tek – tek – doum », puis « Yallah »), puis l'instru part et **seul le micro** est enregistré ;
2. la voix apparaît en deuxième piste sous l'instru, calée automatiquement. On mesure le retard entre le lancement du micro et celui de l'instru, plus la latence des haut-parleurs, et un curseur permet d'ajuster à la main ;
3. on peut ajouter une troisième piste de **percussions** : un rythme de la Table joué au tempo de l'instru, qu'on entend pendant la prise sans qu'il soit enregistré par le micro ;
4. on règle des **effets** (réverbération « Riad », écho calé sur le tempo, voix radio, ampli guitare) sur toute la voix ou seulement sur un passage sélectionné en glissant dessus. Techniquement, la voix passe par une branche sèche et une branche avec effets, et on change leur dosage aux bons moments, avec un fondu de 20 ms pour éviter un clic ;
5. on garde le résultat : le même graphe audio est rejoué hors temps réel puis encodé en WAV (un encodeur écrit à la main). Le format est choisi pour rester sous la limite de 25 Mo de l'API. Le mix part dans Mes prises, ou se télécharge. On peut aussi créer une **affiche** PNG de la prise (pochette, titre, onde de la voix) pour la partager.

Pour tester sans micro, j'ai utilisé le faux micro de Chrome : prise, sélection, effets et envoi marchent de bout en bout. Le seul cas que le faux micro ne couvre pas, c'est le vrai micro avec un casque : celui-là se vérifie à la main.

### 5.11 Les derniers ajouts

- **Téléchargement.** En relisant le sujet, je me suis rendu compte que le download n'était plus visible : l'API envoyait le fichier, mais l'interface permettait seulement de l'écouter. Le lecteur a un bouton Télécharger qui réutilise le fichier déjà chargé, avec un nom de fichier nettoyé des caractères interdits.
- **Renommer une piste.** On pouvait créer, lire et supprimer une piste, mais pas la modifier. Une route `PATCH /api/tracks/:id/title` et un crayon dans Mes pistes complètent le CRUD.
- **Le ciel de la médina.** En haut de l'Accueil et derrière la connexion, un ciel suit l'heure réelle : aube rose, journée, coucher violet et safran, nuit étoilée avec la lune. Le soir, les fenêtres de la ville s'allument une par une à l'ouverture, et pendant la lecture le soleil ou la lune pulse avec la musique. La carte de connexion prend la teinte du ciel. Pour la démo, `?heure=22` dans l'adresse force l'heure.
- **Transitions.** Les pages passent de l'une à l'autre en fondu (View Transitions API), et la pochette d'une instru « vole » jusqu'à la session studio.
- **Nettoyage.** J'ai retiré les messages de débogage, une fonction qui n'était plus appelée que par son test, et les textes qui parlaient encore de pages disparues. Le build ne télécharge plus les polices, pour qu'il marche même sans connexion le jour de la démo.

---

## 6. Les tests

Le sujet demande des tests pour chaque nouveauté. Chaque étape a été commitée avec ses tests, tous verts.

| | Fin du TP3 | Rendu |
|---|---|---|
| Tests Angular (Vitest) | 21 | **383**, dans 64 fichiers, tous verts |
| Tests backend (`node:test`) | 2 | **74**, dans 6 fichiers, tous verts |
| Routes de l'API | 8 | 28 |

Pour les lancer : `npm test` dans `frontend-starter/` et dans `backend/`. Le build (`npx ng build`) passe sans avertissement.

**Comment c'est testé.**

- Le faux navigateur des tests (jsdom) ne connaît ni la WebAudio API, ni le micro, ni le canvas. Les services audio sont donc testés avec un faux `AudioContext` qui note comment les nœuds sont branchés, et le micro avec un faux `getUserMedia` et un faux `MediaRecorder`.
- Côté serveur, les méthodes Mongoose sont remplacées par des faux : chaque test vérifie la requête envoyée à MongoDB et la réponse HTTP, sans base de données.
- Les fonctions pures, elles, se testent directement avec des valeurs connues. Par exemple : 440 Hz donne La4 ; 120 BPM donne un temps de 0,5 s ; à 22 h on a la phase « nuit » avec la lune.

**Ce qui est couvert, par domaine.**

| Domaine | Fichiers de test | Exemples de ce qui est vérifié |
|---|---|---|
| Moteur audio et lecteur | `audio-engine.service`, `audio-player`, `audio-analysis`, `practice`, `playback.service` | ordre de la chaîne WebAudio, un seul contexte audio, boucle A-B et entraîneur, le lecteur reste le même en changeant de page |
| Public, recherche, bibliothèque | `track.service`, `tracks-page`, `search-page`, `library`, `search` | interrupteur public, une seule requête après la frappe, recherche sans accents, renommer (Entrée envoie, Échap annule) |
| Social | `social.service`, `friends-page`, `feed`, `halqa`, `social.test.js` | invitations croisées, retrait d'un ami qui arrête les partages, partage limité aux amis, activité triée |
| Studio | `studio-mix`, `studio-session`, `amp`, `recorder.service`, `poster` | sélection d'un passage, plan des effets dans le temps, calage de la voix, format WAV, coups de percus au bon tempo, mode Voix anti-larsen |
| Outils et Table | `pitch`, `metronome`, `tools-page`, `moroccan-synth`, `rhythms`, `dj-page` | les 6 cordes reconnues à 0,5 % près, clics programmés à l'avance, les 16 instruments jouent à l'heure demandée |
| Identité | `cover-tiles`, `backdrop`, `sky`, `medina-sky`, `greeting`, `theme.service`, `transition` | même titre = même pochette, salutation selon l'heure, ciel selon l'heure, thème mémorisé |
| API | `tracks-public`, `tracks-takes`, `likes`, `social`, `demo-data` | 404 au lieu de 403, recherche échappée, `basedOn` vérifié, titre entre 1 et 120 caractères |

**Bugs trouvés par les tests.** C'est ce qui m'a le plus convaincu de leur intérêt :

- la position d'un commentaire qui changeait pendant la frappe ;
- la recherche d'amis qui ne s'affichait pas (signal manquant, application sans zone.js) ;
- l'aiguille de l'accordeur qui affichait « Juste » pour une corde fausse ;
- une erreur au clavier sur la Table quand la touche n'avait pas de cible ;
- une prise de démo privée que les amis censés la commenter ne pouvaient pas lire, trouvée par la vérification du plan des données de démo.

---

## 7. Captures d'écran

Elles sont dans `screenshots/tp4/` (et `tp1` à `tp3` pour les TP précédents).

| | |
|---|---|
| ![Accueil](screenshots/tp4/01-accueil.png) Accueil, ciel du soir | ![Connexion](screenshots/tp4/17-connexion-nuit.png) Connexion, la nuit |
| ![Récemment ajouté](screenshots/tp4/02-recherche-recents.png) Recherche, champ vide : récemment ajouté | ![Recherche](screenshots/tp4/03-recherche-fes.png) Recherche « fes » |
| ![Mes pistes](screenshots/tp4/04-mes-pistes.png) Mes pistes : upload, public, partage, renommer | ![Lecteur](screenshots/tp4/12-lecteur-telecharger.png) Lecteur avec « Télécharger » |
| ![Partagées](screenshots/tp4/05-partagees.png) Partagées avec moi | ![Aimées](screenshots/tp4/11-aimees-sombre.png) Aimées, en sombre |
| ![Tes gens](screenshots/tp4/06-halqa-gens.png) Halqa › Tes gens | ![Activité](screenshots/tp4/07-halqa-activite.png) Halqa › Activité |
| ![Record](screenshots/tp4/08-studio-record.png) Studio › Record : choisir une instru | ![Session](screenshots/tp4/13-studio-session.png) Session studio : instru, percus Chaâbi, voix avec réverb « Riad » |
| ![Décompte](screenshots/tp4/16-decompte-darbouka.png) Décompte à la darbouka | ![Affiche](screenshots/tp4/15-affiche-prise.png) Affiche d'une prise |
| ![Table](screenshots/tp4/09-studio-table.png) Studio › Table | ![Halqa sur téléphone](screenshots/tp4/14-halqa-telephone.png) Halqa sur téléphone |
| ![Accueil sombre](screenshots/tp4/10-accueil-sombre.png) Accueil en thème sombre | |

---

## 8. Ce que je retiens

**Sur le projet.** J'ai sous-estimé à quel point montrer l'appli à quelqu'un change tout. Les fonctionnalités marchaient et étaient testées, mais le larsen, la Halqa que personne ne comprenait et le studio qui n'était pas pratique, je ne les ai vus qu'en me mettant à la place de quelqu'un qui découvre. Si c'était à refaire, je ferais ce test bien plus tôt.

**Sur l'usage de l'assistant.**

- Le code a été écrit à deux. L'assistant allait vite sur les parties longues à taper, et moi j'ai développé une partie du code, relu ce qu'il proposait, corrigé ce qui n'allait pas et testé chaque étape dans le navigateur avant de la valider. Rien n'a été commité sans que je l'aie essayé.
- Lui demander une page d'aperçu avant de coder un changement de design m'a évité de partir dans de mauvaises directions. Je pouvais dire non à un logo ou à un thème sans avoir perdu une journée.
- Il va vite, donc il faut relire et essayer. Il a par exemple proposé des choses qui passaient les tests mais ne marchaient pas en vrai (l'ouverture animée du ciel ne se déclenchait pas à cause des transitions de pages), et c'est en regardant l'écran qu'on l'a vu.
- Les tests et les fonctions pures ont rendu le travail avec lui plus sûr : quand il modifiait quelque chose, je savais tout de suite si ça cassait ailleurs.
- J'ai gardé la main sur les choix : la direction marocaine, le refus des logos proposés, la manière dont le studio devait marcher, et ce qui reste ou part au nettoyage.

**Limites connues.**

- La latence du micro dépend de la machine. Le calage automatique la compense en grande partie, mais sur une prise très rapide il peut falloir ajuster à la main.
- La recherche publique côté serveur tient encore compte des accents (seule la recherche dans ma bibliothèque les ignore).
- Pas de notifications en temps réel : une nouvelle demande d'ami apparaît quand on recharge.

**Si j'avais plus de temps.** Plusieurs prises dans le studio (doubler sa voix), couper et déplacer un passage, des notifications par WebSocket, et une recherche serveur insensible aux accents.
