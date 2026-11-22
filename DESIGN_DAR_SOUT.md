# Dar Sout — fiche de mise en œuvre du design

> À placer à la racine du dépôt `AngularM1_Miage_2026_2027_TP123/`, puis à donner à Claude Code.
> Choix validés par Youssef le 22 novembre 2026 dans le cahier de design v2.
> Référence visuelle : le fichier `dar-sout-v2.html` (cahier v2), à ouvrir dans un navigateur.

## 0. Règles pour Claude Code

- Travailler **étape par étape** (sections 2 à 10). Une étape = un commit, et tous les tests (`npm test` dans `frontend-starter` et `backend`) passent à la fin de chaque étape.
- Chaque nouvelle fonction pure a ses **tests unitaires** (exigence du TP4). Les 233 tests Angular et 48 tests backend existants doivent rester verts.
- Garder la stack actuelle : Angular 22 standalone, zoneless, Signals, Vitest, WebAudio sans bibliothèque, `<canvas>` pour les visualisations.
- Toutes les couleurs passent par les variables CSS de `styles.css`. Aucune couleur en dur dans les composants, sauf le nuancier des pochettes (section 6), qui est une donnée.
- Après chaque étape, ajouter une ligne dans `REPORT.md` (nouvelle mission « M-Design Dar Sout »).
- Règles de style à respecter partout : une seule couleur d'accent par écran, pas de dégradé violet/bleu, pas de verre dépoli sauf sous le lecteur et la barre du haut, pas d'emoji, animations courtes (250 à 350 ms) et respect de `prefers-reduced-motion`.

## 1. Récapitulatif des choix

| Sujet | Choix |
|---|---|
| Nom | **Dar Sout** — en arabe **دار الصوت** — slogan « Ta musique a une maison. » |
| Logo | **L1d « Bab Agnaou »** : deux arches emboîtées et trois barres d'égaliseur |
| Présentation du logo | Horizontale (icône + nom + arabe à côté), en version normale et en version inversée sur fond brique |
| Palette | **P1 « Remparts de Marrakech »**, en clair et en sombre |
| Apparence | Réglage **Auto / Clair / Sombre**, Auto par défaut |
| Typographie | **T3** : Instrument Sans (latin) + Aref Ruqaa (arabe) |
| Pochettes | **C2** carreaux, couleurs tirées du nuancier de zellige, variante **C2b avec joints** (à confirmer par Youssef) |
| Fond « En lecture » | **F3 « Selon le tempo »** : dunes sous 90 BPM, trait de qalam à partir de 90 BPM. Vitesse = tempo, respiration = basses, couleurs = pochette |
| Pochette en lecture | Découpée en **arche** sur l'écran En lecture uniquement (I6) |
| Micro-interactions | **M1 à M5** (détail en section 9) |
| Salutation | Selon l'heure, en darija ou en amazigh (I3) |
| Plus tard | Studio Record (I1), à tester ensuite. Écartés : sons d'interface, mode Lila. Page Amis en halqa, quand il y aura plusieurs comptes |

## 2. Renommage

- Remplacer « Guitar Practice Cloud » (et les variantes) par **Dar Sout** partout : `index.html` (`<title>`), cadre de l'app, pages connexion et inscription, `README`, `REPORT.md`, manifest/favicon si présents.
- Sous le nom, afficher **دار الصوت** en Aref Ruqaa, couleur accent, `lang="ar"`.

## 3. Palette P1 et variables CSS

Dans `frontend-starter/src/styles.css`, remplacer les couleurs actuelles (sable + vert « Surf Green ») par ces jetons. Garder les noms de variables existants si possible, en les mappant ; sinon introduire ceux-ci et migrer.

```css
:root {
  /* P1 clair */
  --bg:#FAF8F7; --surf:#FFFFFF; --sunk:#F2EDEA; --line:#E5DCD8;
  --ink:#1F1714; --mute:#7A6A64; --acc:#B5412C; --acc2:#C98A2E; --on-acc:#FFFFFF;
  --np-bg:#0D0A09;   /* fond de l'écran En lecture, toujours sombre */
  color-scheme: light;
}
/* Auto : suit le système quand l'utilisateur n'a rien forcé */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg:#140E0C; --surf:#1F1714; --sunk:#271D19; --line:#33261F;
    --ink:#F5EEEA; --mute:#A8958D; --acc:#E3654B; --acc2:#E8B95A; --on-acc:#1A0F0C;
    color-scheme: dark;
  }
}
/* Sombre forcé */
:root[data-theme="dark"] {
  --bg:#140E0C; --surf:#1F1714; --sunk:#271D19; --line:#33261F;
  --ink:#F5EEEA; --mute:#A8958D; --acc:#E3654B; --acc2:#E8B95A; --on-acc:#1A0F0C;
  color-scheme: dark;
}
```

- Le vert actuel doit disparaître complètement (`grep` sur l'ancien hex et l'ancien nom de variable).
- Accent actif dans la barre latérale : fond `color-mix(in srgb, var(--acc) 15%, transparent)`, texte `var(--acc)`.

## 4. Apparence Auto / Clair / Sombre

**Comment marche Auto :** le navigateur expose le réglage du système (`prefers-color-scheme`). Si le Mac, le PC ou le téléphone est en mode sombre (manuellement ou automatiquement le soir), l'app passe en sombre toute seule, et elle change en direct si le système change.

À faire :
- `shared/services/theme.service.ts` : signal `preference: 'auto' | 'light' | 'dark'` (défaut `auto`), signal calculé `resolved: 'light' | 'dark'` (écoute `matchMedia('(prefers-color-scheme: dark)')` avec `addEventListener('change')`).
- Un `effect` pose `document.documentElement.dataset.theme = 'light' | 'dark'` quand la préférence est forcée, et **retire** l'attribut en mode `auto` (le CSS de la section 3 prend alors le relais).
- Mémoriser la préférence dans `localStorage` (clé `darsout-theme`, lecture et écriture dans un `try/catch`). Option : l'enregistrer aussi dans le profil (`PUT /api/users/me`, champ `theme`) pour qu'elle suive le compte.
- Éviter le flash au chargement : petit script inline dans `index.html`, avant Angular, qui lit `localStorage` et pose `data-theme`.
- Contrôle segmenté « Auto · Clair · Sombre » dans la page **Profil** (section Apparence). Le segment sélectionné a la forme d'une petite arche : `border-radius: 999px 999px 5px 5px`.
- Tests : préférence par défaut, persistance, `resolved` en auto selon un `matchMedia` simulé, attribut posé ou retiré.

## 5. Logo L1d « Bab Agnaou » et typographie

### Polices (T3)

Dans `index.html` :

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Aref+Ruqaa:wght@400;700&display=swap">
```

```css
--font-sans: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
--font-ar: 'Aref Ruqaa', 'Noto Naskh Arabic', 'Geeza Pro', serif;
```

Titres : graisse 700, `letter-spacing: -0.025em` (jusqu'à `-0.045em` pour les très grands titres).

### Icône (grille 100 × 100)

`fg` = couleur du dessin, `bg` = couleur du fond de l'icône (les barres sont « percées » dans l'arche pleine).

```html
<svg viewBox="0 0 100 100" aria-hidden="true">
  <path d="M24 86V60A31 31 0 1 1 76 60V86" fill="none" stroke="FG" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M33 86V62A21 21 0 1 1 67 62V86Z" fill="FG"/>
  <rect x="42"    y="68" width="4.5" height="12" rx="2.25" fill="BG"/>
  <rect x="47.75" y="58" width="4.5" height="22" rx="2.25" fill="BG"/>
  <rect x="53.5"  y="64" width="4.5" height="16" rx="2.25" fill="BG"/>
</svg>
```

- Icône d'app : fond `var(--acc)`, dessin `var(--on-acc)`, coins `border-radius: 22.5%`.
- En faire un composant `logo-mark` (inputs : taille, variante `filled` | `tinted`, `animated`).
- **Version animée** (écran de chargement, remplace le loader actuel) : les hauteurs des trois barres suivent l'AnalyserNode quand la musique joue (hauteur = base × (0,45 + 0,9 × niveau de la bande)), sinon une respiration lente. Les barres restent ancrées en bas (y + hauteur = 80).
- Générer favicon (32 et 16 px) et `apple-touch-icon` (180 px) depuis ce SVG.

### Présentations (lockups)

- **Horizontale** (à utiliser par défaut : barre latérale, en-tête, `REPORT.md`) : icône, puis à droite « Dar Sout » (700, ~30 px) et دار الصوت en dessous (Aref Ruqaa, couleur accent).
- **Inversée** (écran de connexion, écran de chargement, page de garde du rapport) : bloc de fond `var(--acc)`, icône sans fond, textes en `var(--on-acc)`.
- La version empilée (icône au-dessus) n'est pas retenue.

## 6. Pochettes C2 (carreaux de zellige)

Fonction pure `shared/utils/cover-tiles.ts`, qui **remplace** la génération actuelle dans `cover-art`. Même titre = même pochette, partout, sans stockage.

1. Titre → nombre : hachage **FNV-1a 32 bits**.
2. Ce nombre = graine d'un générateur **mulberry32**.
3. Tirages, dans cet ordre : fond (chaux si `r() < 0.62`, sinon manganèse), puis 3 émaux distincts du nuancier, puis pour chaque case (lignes puis colonnes) une couleur parmi les 3 et un sens parmi 0°, 90°, 180°, 270°.
4. Chaque case : un quart de cercle dont le coin est en haut à gauche, tourné autour du centre de la case.
5. **C2b** : joint de 1,3 (sur 100) entre les carreaux ; couleur du joint `#D8CEC0` sur fond chaux, `#3A3336` sur fond manganèse ; coins des carreaux arrondis à 0,8.

```ts
export const CHAUX = { name: 'Chaux', hex: '#F1EBE3' };
export const MANGANESE = { name: 'Manganèse', hex: '#1E1A1C' };
export const GLAZES = [
  { name: 'Brique', hex: '#B5412C' }, { name: 'Safran', hex: '#E0A21B' },
  { name: 'Cobalt de Fès', hex: '#2650A0' }, { name: 'Turquoise', hex: '#2C8C99' },
  { name: 'Vert de Fès', hex: '#2F6B4F' }, { name: 'Miel', hex: '#C98A3A' },
  { name: 'Aubergine', hex: '#5B2A4A' }, { name: "Rose de M'Gouna", hex: '#C2546E' },
];

export function fnv1a(s: string): number {
  let h = 2166136261;
  for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export interface TileCover { background: typeof CHAUX; colors: typeof GLAZES; size: number;
  cells: { x: number; y: number; color: number; quarterTurns: number }[]; }

export function tileCover(title: string, size = 4): TileCover {
  const r = mulberry32(fnv1a(title));
  const background = r() < 0.62 ? CHAUX : MANGANESE;
  const pool = [...GLAZES], colors: typeof GLAZES = [];
  for (let i = 0; i < 3; i++) colors.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const cells = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
    cells.push({ x, y, color: Math.floor(r() * 3), quarterTurns: Math.floor(r() * 4) });
  return { background, colors, size, cells };
}
```

- Le composant `cover` dessine ce résultat (SVG ou canvas). Il expose aussi `colors`, qui sert au fond En lecture (section 7).
- Tests : déterminisme (même titre → même résultat), 3 couleurs distinctes, 16 cases, valeurs dans les bornes, deux titres différents → résultats différents.
- Le filigrane khatam et l'avatar en arc actuels peuvent rester s'ils ne surchargent pas l'écran.

## 7. Écran « En lecture » : fond F3

Remplace l'effet d'étoiles actuel.

### 7.1 Tempo de chaque piste (à l'upload)

- **Backend** : ajouter `bpm: Number` (optionnel) au modèle `Track`, et une route `PATCH /api/tracks/:id/bpm` (propriétaire seulement, valeur entre 40 et 220), à documenter dans `API_CONTRACT.md`, avec tests.
- **Frontend** : après un upload réussi (et pour les pistes existantes sans `bpm`, à la première lecture), décoder le fichier (`decodeAudioData`), mélanger en mono les 60 premières secondes, calculer le tempo avec la fonction pure ci-dessous, puis l'envoyer au backend.

```ts
// shared/utils/tempo.ts — enveloppe d'énergie à 100 images/s, puis autocorrélation
export function detectBpm(data: Float32Array, sampleRate: number): number {
  const hop = Math.round(sampleRate / 100), n = Math.floor(data.length / hop);
  const logE = new Float32Array(n), onset = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let e = 0; for (let j = i * hop, k = j + hop; j < k; j++) e += data[j] * data[j];
    logE[i] = Math.log(1e-9 + e);
  }
  for (let i = 1; i < n; i++) onset[i] = Math.max(0, logE[i] - logE[i - 1]);
  const score: Record<number, number> = {}; let bestLag = 0, best = 0;
  for (let lag = Math.floor(6000 / 165); lag <= Math.ceil(6000 / 66); lag++) {
    let s = 0; for (let i = 0; i + lag < n; i++) s += onset[i] * onset[i + lag];
    s /= (n - lag);
    const bpm = 6000 / lag;
    const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 100) / 0.9, 2)); // préfère ~100 BPM
    score[lag] = s * prior;
    if (score[lag] > best) { best = score[lag]; bestLag = lag; }
  }
  const a = score[bestLag - 1] ?? 0, b = score[bestLag], c = score[bestLag + 1] ?? 0, den = a - 2 * b + c;
  const refined = den ? bestLag + 0.5 * (a - c) / den : bestLag;
  return Math.round(6000 / refined);
}
```

Tests : générer en mémoire un signal de clics à 96, 124 et 74 BPM (impulsions sur un `Float32Array`) et vérifier le résultat à ±2 BPM près. Dans le cahier, cette fonction trouve 96, 125 et 74.

### 7.2 Rendu (composant `now-playing`, `<canvas>` plein écran sous l'interface)

- Fond de base `--np-bg` (`#0D0A09`), puis un dégradé radial centré un peu au-dessus du milieu : couleur 1 de la pochette (alpha 0,26 + 0,12 × respiration), puis couleur 2 (alpha 0,08), puis transparent.
- **Choix automatique** : `bpm < 90` → dunes, sinon → qalam. Sans `bpm` connu : qalam.
- **Phase** : `phase += dt × bpm / 60` (en temps, compté en battements).
- **Respiration** : à chaque image, moyenne des bandes basses de l'AnalyserNode (bins 1 à 7, fftSize 512). `pulse = max(pulse × 0.9, max(0, low − prevLow) × 5 + low × 0.25)`, puis `prevLow = 0.6 × low + 0.4 × prevLow`.
- **Couleurs** : les 3 couleurs de la pochette (section 6), éclaircies de 18 % (`v + (255 − v) × 0.18`). Au changement de piste, interpolation vers les nouvelles couleurs : `c += (cible − c) × min(1, dt × 2.2)`, soit environ 1,5 s.
- **Qalam** : 3 anneaux autour de la pochette (rayons 1,00 / 1,14 / 1,32 × R, avec R = 0,27 × min(largeur, hauteur)), un anneau par couleur de la pochette. Chaque anneau suit la forme d'onde (`getByteTimeDomainData`, 128 points) : `r = R·k + onde × R × 0.32 + pulse × R × 0.1`. Rotation : un tour toutes les 16 battements, sens alterné d'un anneau à l'autre. Épaisseur de type calame : `lineWidth = dpr × (0.7 + 8.5 × |sin(θ − π/4)|) × (0.55 + 0.9 × pulse)`. Couleurs **opaques** (pré-mélangées avec le fond) pour éviter l'effet « perles » aux jointures.
- **Dunes** : 9 crêtes dans la moitié basse, ondulations sinusoïdales qui avancent avec `phase`, amplitude `h × (0.012 + 0.05 × pulse)`, remplissage de plus en plus opaque vers l'avant, contour légèrement éclairci.
- **Performance** : `requestAnimationFrame` seulement quand l'écran est ouvert, canvas à `devicePixelRatio` limité à 2, aucune allocation dans la boucle. Si `prefers-reduced-motion` : une seule image fixe, mise à jour au changement de piste.
- Code de référence complet : fonctions `frame`, `qalam`, `dunes` et `backdrop` dans `dar-sout-v2.html`.

### 7.3 Pochette en arche (I6)

Sur l'écran En lecture seulement, la pochette est découpée en arche outrepassée (`viewBox 0 0 100 124`, chemin `M10 124V64A40 40 0 1 1 90 64V124Z` en `clipPath`), avec `filter: drop-shadow(0 24px 40px rgba(0,0,0,.55))`. Partout ailleurs, les pochettes restent carrées. Rendre la pochette à pleine résolution pour qu'elle reste nette.

### 7.4 Ouverture

L'écran En lecture s'ouvre par une arche qui grandit depuis le lecteur : `mask-image` (SVG d'arche), `mask-size` animé de `0%` à `340%`, en 0,8 s, `cubic-bezier(.2,.75,.15,1)`.

## 8. Salutation (I3)

`shared/utils/greeting.ts` existe déjà. L'adapter : avant 12 h « Sbah lkhir », de 12 h à 18 h « Azul » (ⴰⵣⵓⵍ), après 18 h « Msa lkhir », suivi du prénom. Tests sur les heures limites.

## 9. Micro-interactions M1 à M5

| Code | Où | Détail |
|---|---|---|
| M1 | Bouton lecture (lecteur et En lecture) | Le triangle se transforme en deux barres : deux `<path>` de 4 points chacun, avec `transition: d .28s cubic-bezier(.4,0,.2,1)`. Lecture : `M8 5L8 19L13.5 15.5L13.5 8.5Z` + `M13.5 8.5L13.5 15.5L19 12L19 12Z`. Pause : `M6.5 5L6.5 19L10.5 19L10.5 5Z` + `M13.5 5L13.5 19L17.5 19L17.5 5Z`. `aria-label` mis à jour |
| M2 | « J'aime » | Étoile à 8 branches (khatam) qui se remplit (accent) avec un rebond de 0,45 s, et 8 petits losanges qui partent dans l'axe des branches (0,6 s) |
| M3 | Survol des pochettes | Reflet radial qui suit le pointeur (`--gx`, `--gy`, `mix-blend-mode: soft-light`) et légère inclinaison 3D (±7°) |
| M4 | Curseurs volume, égaliseur et balance | Le bouton du curseur est une étoile à 8 branches qui tourne avec la valeur (`rotate(valeur × 2.7deg)`), sur un `<input type="range">` natif conservé pour l'accessibilité |
| M5 | Interrupteur public / privé | Bouton à poignée en forme d'arche (`border-radius: 11px 11px 3px 3px`) qui glisse avec un ressort, `role="switch"` et `aria-checked` |

Tous respectent `prefers-reduced-motion` et gardent un état de focus visible.

## 10. Ordre conseillé

1. Palette P1 et apparence Auto / Clair / Sombre (sections 3 et 4)
2. Polices T3, renommage, logo L1d et présentations (sections 2 et 5)
3. Pochettes C2b (section 6)
4. Tempo : champ `bpm`, route, détection, tests (section 7.1)
5. Fond En lecture F3, pochette en arche, ouverture (sections 7.2 à 7.4)
6. Micro-interactions et salutation (sections 8 et 9)
7. Relecture de toutes les pages en clair et en sombre, mise à jour de `REPORT.md`

## Plus tard (non inclus)

- **Record (I1)** : bouton « Poser ma voix » sur une instru, qui ouvre une page Record avec l'instru et son tempo chargés, plusieurs prises, et des effets Lhwa (autotune), Tadelakt (compresseur), Hammam (réverbe), Écho de l'Atlas (delay) et Sahara (saturation). Youssef le testera après cette étape.
- **Page Amis en halqa (I2)**, quand il y aura plusieurs comptes.
