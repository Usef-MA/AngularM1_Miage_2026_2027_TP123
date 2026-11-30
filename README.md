# Dar Sout (دار الصوت)

**« Ta musique a une maison. »** Dar Sout veut dire « la maison du son » en darija.
C'est une application web pour écouter, travailler, enregistrer et partager de la musique,
avec une identité marocaine. Mini-projet du TP4 (M1 MIAGE, Technologies Web), construit sur le
prototype des TP1 à TP3. Angular 22, Express 5, MongoDB Atlas, et la WebAudio API pour tout le son.

🎬 **Vidéo de démonstration : [voir la vidéo sur Google Drive](https://drive.google.com/file/d/1ayCoA76o63pODz7c54ih92FwkccRr4_4/view?usp=sharing)**

![Accueil de Dar Sout, ciel du soir](screenshots/tp4/01-accueil.png)

## Ce qu'on peut faire

- **Écouter** avec un vrai lecteur studio : forme d'onde cliquable, vu-mètres stéréo, spectre animé,
  égaliseur 3 bandes et balance. Le lecteur reste en place quand on change de page.
- **Travailler** un morceau : boucle A-B, ralenti sans changer la note, entraîneur de vitesse,
  accordeur au micro et métronome.
- **Poser sa voix** sur une instru dans une petite session studio, comme dans un logiciel de musique.
- **Partager** : pistes privées par défaut, publiques en un clic ou partagées avec ses amis,
  et un partage qu'on peut arrêter. Les amis forment la **Halqa**, avec leur activité et des
  commentaires placés à un moment précis de la piste.
- **Chercher** partout depuis une seule barre (⌘K) : sa bibliothèque, les pistes publiques et les gens,
  avec les **fichiers récemment ajoutés** quand le champ est vide.
- Importer, renommer, télécharger et supprimer ses fichiers audio.

## Les points les plus originaux

1. **La session studio.** On choisit une instru, un décompte de quatre temps est joué à la darbouka,
   puis seul le micro est enregistré. La voix apparaît sous l'instru, calée automatiquement sur le beat
   (la latence du micro est mesurée). On peut ajouter une piste de percussions marocaines au tempo de
   l'instru, mettre des effets (réverbération « Riad », écho, voix radio) sur toute la voix ou seulement
   sur un passage sélectionné à la souris, puis enregistrer le mix ou le télécharger en WAV.
   Une affiche PNG de la prise peut être générée pour la partager.
2. **Un ciel de médina qui suit l'heure réelle**, en haut de l'Accueil et derrière la connexion :
   aube rose, journée, coucher violet et safran, nuit étoilée avec la lune au-dessus de la Koutoubia.
   Le soir, les fenêtres de la ville s'allument une par une, et pendant la lecture le soleil ou la
   lune pulse avec la musique.
3. **Des instruments marocains synthétisés**, sans aucun fichier son : darbouka, bendir, qraqeb,
   guembri et oud (algorithme de Karplus-Strong), ghaïta, youyou. Ils servent à la **Table**
   (une boîte à rythmes avec les rythmes Gnaoua, Chaâbi, Maqsum et Malfuf), au décompte et aux percus du studio.
4. **Des pochettes en zellige uniques** pour chaque piste, calculées à partir du titre : même titre,
   même pochette partout, sans stocker d'image.
5. **Un écran « En lecture » qui change selon le tempo** : des dunes sous 90 BPM, des anneaux de
   calligraphie au-dessus, aux couleurs de la pochette. Le tempo est détecté par l'application elle-même.
6. **Une interface pensée comme une maison** avec quatre pièces (Accueil, Bibliothèque, Studio, Halqa),
   une salutation en darija ou en amazigh selon l'heure, et un thème clair ou sombre.

Tout le son passe par la WebAudio API sans bibliothèque audio, et toute la musique est libre de droits
(voir [CREDITS.md](CREDITS.md)) ou fabriquée par le code.

## Pour le rendu du TP4

- vidéo de démonstration : [voir la vidéo sur Google Drive](https://drive.google.com/file/d/1ayCoA76o63pODz7c54ih92FwkccRr4_4/view?usp=sharing) ;
- rapport : [REPORT.md](REPORT.md), qui commence par un tableau « demande du sujet → où la voir » ;
- captures d'écran : [`screenshots/tp4/`](screenshots/tp4/) ;
- tests : `npm test` dans `backend/` (74) et dans `frontend-starter/` (383), tous verts ;
- le ciel suit l'heure réelle ; pour le voir à une autre heure, ajouter `?heure=6`, `?heure=12`,
  `?heure=18` ou `?heure=22` à l'adresse ;
- pour la session studio, un casque est conseillé (sinon le micro capte les haut-parleurs).

| | |
|---|---|
| ![Session studio](screenshots/tp4/13-studio-session.png) Session studio | ![Connexion la nuit](screenshots/tp4/17-connexion-nuit.png) Connexion, la nuit |
| ![Mes pistes](screenshots/tp4/04-mes-pistes.png) Mes pistes | ![Halqa](screenshots/tp4/06-halqa-gens.png) La Halqa |

## Prérequis

- Node.js 22 ou plus récent ;
- un compte MongoDB Atlas par binôme ;
- Git et un navigateur récent.

Consulter [ATLAS_SETUP.md](ATLAS_SETUP.md) pour créer la base de données.

## Démarrer le backend

```bash
cd backend
cp .env.example .env
```

Renseigner dans `.env` l’URI MongoDB Atlas et le secret JWT. Ne jamais publier
ce fichier ni copier un secret dans le code Angular.

```bash
npm install
npm start
```

Le backend écoute normalement sur `http://localhost:3000`.

## Démarrer le frontend

Dans un autre terminal :

```bash
cd frontend-starter
npm install
npm start
```

Ouvrir `http://localhost:4200`. Le compte de démonstration est
`demo@example.com` / `Demo1234!`.

### Données de démonstration (facultatif)

Pour voir des amis, des partages, une activité et des commentaires dès la connexion :

```bash
cd backend
npm run seed:demo   # amis Sanaa, Amine, Karim (mot de passe : variable DEMO_FRIENDS_PASSWORD du .env)
```

Ce script peut être relancé : il retire d'abord ce qu'il avait créé. La bibliothèque
« Musique libre » (12 morceaux Creative Commons / domaine public, voir
[CREDITS.md](CREDITS.md)) s'importe avec `backend/scripts/seed-free-music.mjs`
(mode d'emploi en tête du fichier, API lancée).

## Documents de travail

- [SUJET_ETUDIANT_TP1.md](SUJET_ETUDIANT_TP1.md), [SUJET_ETUDIANT_TP2.md](SUJET_ETUDIANT_TP2.md) et [SUJET_ETUDIANT_TP3.md](SUJET_ETUDIANT_TP3.md) : missions des trois séances, et [SUJET_ETUDIANT_TP4.md](SUJET_ETUDIANT_TP4.md) pour le mini-projet ;
- [API_CONTRACT.md](API_CONTRACT.md) : endpoints, authentification et formats échangés ;
- [RAPPORT_IA_MODELE.md](RAPPORT_IA_MODELE.md) : modèle de compte rendu.
- [CONSEILS_POUR_UTIISER_ASSISTANT_AI.md](CONSEILS_POUR_UTIISER_ASSISTANT_AI.md) : utiliser correctement un assistant IA, quel que soit l’outil choisi.

Le backend contient également ses propres consignes pour les assistants :
[`backend/AGENTS.md`](backend/AGENTS.md), [`backend/CLAUDE.md`](backend/CLAUDE.md),
[`backend/GEMINI.md`](backend/GEMINI.md) et
[`backend/best-practices.md`](backend/best-practices.md). Elles couvrent
Node.js, Express, Mongoose, MongoDB, l’authentification, Multer, les uploads,
les logs et les tests.

Les fichiers audio présents dans `frontend-starter/fichiers-audio-de-test/` sont
des fixtures fournies pour les essais. Aucun fichier uploadé, dossier de
dépendances (`node_modules`), fichier `.env` ou identifiant local n’est inclus.
