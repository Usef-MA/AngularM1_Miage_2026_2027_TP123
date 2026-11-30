# Dar Sout (دار الصوت) — ex « Guitar Practice Cloud », package étudiant

Application de musique : écouter, travailler, enregistrer et partager des pistes audio
(Angular 22 + Express 5 + MongoDB Atlas). Ce dépôt contient les TP1 à TP3 puis le
**mini-projet du TP4**, décrit dans [REPORT.md](REPORT.md) (fonctionnalités, choix
techniques, missions, tests, captures d'écran et tableau « demande du sujet → où la trouver »).

## Pour le rendu du TP4

- rapport : [REPORT.md](REPORT.md), qui commence par un tableau « demande du sujet → où la voir » ;
- captures d'écran : [`screenshots/tp4/`](screenshots/tp4/) ;
- tests : `npm test` dans `backend/` (74) et dans `frontend-starter/` (383) ;
- après la connexion, l'app s'ouvre sur l'**Accueil** ; les pièces sont Bibliothèque,
  Studio et Halqa (amis), la recherche est en haut (⌘K / Ctrl+K) ;
- le ciel de l'Accueil et de la connexion suit l'heure réelle ; pour le voir à une autre
  heure, ajouter `?heure=6`, `?heure=12`, `?heure=18` ou `?heure=22` à l'adresse ;
- pour la session studio, un casque est conseillé (sinon le micro capte les haut-parleurs).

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
