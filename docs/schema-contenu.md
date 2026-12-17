# Schéma du contenu : rédiger des quiz pour Quiz'in

Référence technique complète : `content/README.md` (contrôles du build).

**Qui rédige** : Claude Code rédige les questions et les vérifie avec des sources web (Bluff et quiz difficiles : une URL
par réponse dans `docs/relecture-<lot>.md`, deux sources quand c'est possible ; sans source fiable, la question est
retirée ou remplacée). Quiz faciles et moyens : faits classiques, certitude notée « sûr » ou « à vérifier », tout
doute est retiré. Le développeur relit un échantillon, en priorité les questions « à vérifier » (en tête de chaque
fichier de relecture). La règle des faits vérifiés (deux sources quand c'est possible) reste valable.
Chaque quiz est **un fichier JSON** dans `content/quizzes/`, nommé d'après son identifiant. Le Bluff aussi :
la banque d'origine (`content/sources/`) n'est plus lue, on écrit directement le JSON.

## Ce qui manque (point 1 : 20 ou 30 questions par thème)

Un thème propose 20 ou 30 questions dès que **tous ses quiz réunis** en ont autant. Le plus simple : ajouter des
quiz de 10 questions dans le thème.

| Thème (texte exact du champ `theme`) | Quiz : manque pour 20 / 30 | Bluff : manque pour 15 / 20 |
|---|---|---|
| Culture générale | 0 / 0 | 0 / 0 |
| Cinéma et séries | 0 / 0 | 0 / 0 |
| Loisirs | 0 / 0 | 0 / 0 |
| Sciences et nature | 0 / 0 | 0 / 0 |
| Géographie | 0 / 0 | 0 / 0 |
| Histoire | 0 / 0 | 0 / 0 |
| Musique | 0 / 0 | 0 / 0 |
| Sport | 0 / 0 | 0 / 0 |

Quiz : manques comblés par le lot Q1 (octobre 2026) ; chaque thème a au moins 30 questions. Bluff : état après le lot B3 (octobre 2026) : 30 questions dans chaque catégorie, 40 en Histoire.

## Règles communes à tous les jeux

- **`id` du quiz** : minuscules, chiffres et tirets (`histoire-de-france-2`), identique au nom du fichier, unique.
- **`id` des questions** : unique dans le quiz, court préfixe du quiz puis numéro (`hf2-01` à `hf2-10`). Ne jamais
  renuméroter une question déjà publiée : l'identifiant sert à mémoriser les questions déjà jouées.
- **`theme`** : un des 8 thèmes, écrit exactement : `Culture générale`, `Cinéma et séries`, `Loisirs`,
  `Sciences et nature`, `Géographie`, `Histoire`, `Musique`, `Sport`.
- **`title`** : court, sans préfixe de jeu (pas de « Bluff : »).
- **`description`** : 160 caractères au plus.
- **`audience`** : `all`, `kids` ou `experts`. **`poster`** : `pink`, `blue`, `green`, `orange`, `red`, `cyan`,
  `violet` ou `gold`. **`addedAt`** : date `AAAA-MM-JJ` (tri « Nouveautés » du Quiz et du Bluff, du plus récent au plus ancien). **`featuredRank`** (facultatif) : place 1 à 10 du Top 10. Le tri « Populaires » (Quiz et Bluff) n'est **pas une vraie statistique** : il range d'abord le Top 10 manuel (`featuredRank`), puis les autres quiz du plus récent au plus ancien ; aucune partie n'est comptée.
- **`level`** (facultatif) : `easy`, `medium` ou `hard` (sinon déduit de la moyenne des difficultés).
- **`difficulty`** de chaque question : 1, 2 ou 3.
- **`reviewStatus`** : note libre de relecture, jamais importée.
- Au moins **10 questions** par quiz. Texte original, faits vérifiés auprès de deux sources, public familial.

## Quiz (choix multiples et réponse libre)

- `options` : exactement 4 propositions ; `correctIndex` : 0 à 3 (équilibrer A, B, C, D dans un quiz).
- `acceptedAnswers` : autres écritures acceptées en réponse libre (nom seul, nombre en chiffres et en lettres).
  Inutile d'y mettre casse, accents, article ou petites fautes : déjà acceptés.
- Pas d'énoncé du type « Lequel de ces… » (il doit marcher sans les propositions).
- `explanation` (facultatif) : une phrase. `timeLimit` (facultatif) : secondes.
- La `difficulty` de chaque question (1 Facile, 2 Moyen, 3 Difficile) sert aussi au choix « Difficulté » d'une partie
  tirée dans des thèmes (écran « Ta partie ») : le build calcule pour chaque quiz le nombre de questions par niveau
  (`levelCounts`, écrit dans `import/quizzes.json`, jamais à la main).
- **Thème à la une** (carte « Thème de la semaine » du catalogue Quiz) : fichier `content/featuredTheme.json`,
  `{ "theme": "Histoire" }`, le texte exact du champ `theme` d'un quiz classique (le build refuse un thème inconnu).
  Pour changer de thème : modifier ce fichier, `npm run build`, puis réimporter `/quizzes`. Fichier absent : l'app
  prend le thème le plus joué sur le téléphone de l'hôte, sinon celui qui a le plus de questions.

```json
{
  "id": "histoire-de-france-2",
  "title": "Histoire de France : les grandes dates",
  "theme": "Histoire",
  "description": "Rois, révolutions et républiques : dix dates qui ont fait la France.",
  "audience": "all",
  "poster": "red",
  "addedAt": "2026-10-20",
  "level": "medium",
  "reviewStatus": "à relire",
  "questions": [
    {
      "id": "hf2-01",
      "text": "En quelle année Napoléon Bonaparte est-il sacré empereur ?",
      "options": ["1799", "1804", "1815", "1789"],
      "correctIndex": 1,
      "acceptedAnswers": ["1804"],
      "difficulty": 2,
      "explanation": "Le sacre a lieu le 2 décembre 1804 à Notre-Dame de Paris."
    }
  ]
}
```

## Bluff

`"gameType": "bluff"`. Pas de `options`, `correctIndex`, `music` ni `ask`.

- `answer` : la vraie réponse, une phrase de **100 caractères au plus**, courte et peu connue.
- `acceptedAnswers` : autres écritures de la vraie réponse (peut être vide).
- `decoys` : **2 ou 3** leurres crédibles et faux, même ton et même longueur, 100 caractères au plus ; jamais
  équivalents à la vraie réponse (le build le refuse).
- `example` (facultatif) : une fausse réponse écrite exprès dans la même forme que les leurres, affichée par la TV
  pendant l'écriture (bandeau « EXEMPLE ») ; 100 caractères au plus, ni la vraie réponse ni un leurre, sans guillemets
  autour (la TV les ajoute), sans mot interdit (le build le refuse). Jamais parmi les choix du vote. Source non
  publique : `content/sources/exemples-bluff.json` (`{ id du quiz: { id de la question: exemple } }`), recopiée dans
  les fichiers par `npm run bluff:examples` (rapport seul), puis `npm run bluff:examples -- --apply`.
- L'énoncé ne doit pas trahir la réponse.

```json
{
  "id": "bluff-sport-insolite",
  "gameType": "bluff",
  "title": "Sports insolites",
  "theme": "Sport",
  "description": "Des règles absurdes et des records improbables : inventez une réponse crédible, démasquez la vraie.",
  "audience": "all",
  "poster": "orange",
  "addedAt": "2026-10-20",
  "reviewStatus": "à relire",
  "questions": [
    {
      "id": "bsi-01",
      "text": "Que portaient les joueurs lors des premiers matchs officiels de hockey sur glace à Montréal ?",
      "answer": "Une balle de caoutchouc coupée en deux, à la place du palet.",
      "acceptedAnswers": [],
      "decoys": [
        "Des patins en os de bœuf attachés par des lanières de cuir.",
        "Un chapeau haut de forme, exigé par le règlement du club."
      ],
      "difficulty": 2
    }
  ]
}
```

*(Exemple de forme seulement : le fait doit être vérifié avant toute publication.)*

## Blind test

`"gameType": "blindTest"`, `"theme": "Musique"`. Chaque question a `ask` et `music`, sans identifiant Deezer.

- `ask` : `title` (« Quel est ce titre ? »), `artist` (« Quel artiste ? ») ou `both` ; alterner titre et artiste.
- `options` : 4 titres ou 4 artistes de la même époque et du même genre ; `acceptedAnswers` contient la bonne.
- `music` : `artist`, `title`, `startS` (0 à 10), `titleAliases` et `artistAliases` facultatifs.
- **Caractères** (octobre 2026, refusés par le build) : tout caractère affiché (titre, thème, description, énoncé,
  propositions, réponse attendue, explication, Bluff, orthographe affichée d'un morceau) doit exister dans
  toutes les polices des écrans : Bowlby One et Nunito de la TV (`@fontsource`, tous sous-ensembles), du site
  des joueurs (`app/public/fonts`, latin seulement) et de l'appli (`@expo-google-fonts`). En pratique : alphabet
  français et ponctuation courante ; pas de ő, ł, ń, ř, ō… ni de lettres décomposées (texte en NFC). Le build
  donne le quiz, la question, le caractère et les polices qui ne l'ont pas (`content/scripts/fontCoverage.ts`).
- Un morceau n'apparaît que dans un seul blind test (le build refuse un doublon) ; aucune version explicite.
- **Variété** (octobre 2026, refusée par le build) : dans un blind test, les 40 propositions ont 40 titres
  différents (précisions entre parenthèses ignorées ; un même titre sous deux noms d'artiste, « Jimi Hendrix »
  et « The Jimi Hendrix Experience », est refusé aussi) et chaque artiste n'y apparaît qu'une fois ; une
  mauvaise proposition n'est jamais la bonne réponse d'un autre blind test. « Impossible » : un artiste n'est
  bonne réponse qu'une fois sur l'ensemble des « Impossible », et jamais s'il est bonne réponse d'un autre
  blind test des lots BT-1 à BT-6.
- **Blind test d'un seul artiste** (novembre 2026, `SINGLE_ARTIST_BLIND_TESTS` de `content/scripts/blindTestRules.ts` :
  `charles-aznavour-mixte`) : toutes les propositions sont des titres de cet artiste (le build le vérifie), qui peut
  donc revenir dans les 40 ; les titres restent tous différents.
- Mauvaises propositions : même genre et même époque que le blind test, notoriété comparable, présentes
  chez Deezer en version d'origine (ni live, ni remix, ni reprise), non explicites, titre convenable.
  `npm run music:decoys [-- <quizId> …]` cherche chaque proposition chez Deezer (cache
  `music-check/decoys.json`, une recherche par proposition ; supprimer une entrée pour la refaire) et finit en
  erreur s'il en manque une.
- `genre` (obligatoire, un genre principal) : `pop`, `rock`, `rap`, `chanson`, `discoFunk`, `electro`.
  `decade` (obligatoire) : `1960` à `2020`, ou `all` (toutes époques).
- `level` (obligatoire depuis la refonte de novembre 2026, lot BT-8) : `easy`, `impossible` ou `mixed` (« Tous
  niveaux ») ; `medium` et `hard` restent acceptés. Un blind test fait 10 questions :
  - `easy` : 10 questions de difficulté 1 ; `impossible` : 10 de difficulté 4 (public `experts`) ;
  - `mixed` : difficultés 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, dans cet ordre (le build le vérifie).
- **Niveau d'un morceau** (`difficulty`, mesuré chez Deezer par `scripts/blind-tests/`, seuils dans
  `scripts/blind-tests/thresholds.json`, calibrés sur 12 titres de rap français jugés bien classés) :
  - 1 Facile : artiste connu (300 000 fans ou plus) et morceau parmi ses 5 premiers, ou morceau parmi ses 5
    premiers avec un rang de 800 000 ou plus ;
  - 2 Moyen : artiste connu, morceau au-delà de sa 5e place ;
  - 3 Difficile : artiste moins connu, morceau au rang de 600 000 ou plus, ou 1er ou 2e chez lui ;
  - 4 Impossible : artiste moins connu, morceau au rang sous 550 000 et au-delà de sa 5e place ;
  - place d'un morceau chez son artiste : la meilleure entre son rang dans le « top » Deezer de l'artiste (qui
    suit l'écoute récente) et sa place quand les titres de ce top sont classés par rang.
- **Leurres** : 3 vrais morceaux Deezer par question, du même niveau, de la même langue et de la même époque que
  la bonne réponse, d'artistes jamais vus ailleurs dans le test.
- **Paroles explicites** : refusées, sauf dans les blind tests de genre `rap`. Le build écrit alors `explicitLyrics: true`
  sur la fiche du quiz (d'après le marquage Deezer relevé dans `music-check`) : pastille « Paroles explicites » sur la
  fiche. Rien à écrire à la main.
- L'ancienne définition d'« Impossible » (titres d'album d'artistes connus, rang sous 200 000) est abandonnée :
  ces titres restaient trop faciles à reconnaître par la voix de l'artiste.
- `music.title` et `music.artist` : tels que Deezer les écrit (ce sont eux qui sont vérifiés).
- `music.displayTitle` et `music.displayArtist` (facultatifs) : l'orthographe affichée à l'écran quand celle
  de Deezer est fausse (accents, casse d'un titre français, ponctuation) : « Téléphone » pour « Telephone »,
  « J'traîne des pieds » pour « J'traine des pieds », « Word Up! » pour « Word Up ». Ils remplacent
  titre et artiste partout où ils s'affichent (propositions, révélation) et dans la correction de la Réponse
  libre, sans changer ce qui est vérifié. Une fois normalisés (sans accents, casse ni ponctuation), ils doivent
  être identiques au titre et à l'artiste de Deezer : le build refuse sinon (on corrige l'écriture, jamais le
  morceau). Les propositions écrivent le morceau avec cette orthographe. Les majuscules des titres anglais
  (« The Rhythm Of The Night ») ne sont pas des fautes.
- `startS` : début de l'extrait (0 à 10 avec le minuteur de 20 s).
- **Blind test à œuvres** (Disney, films et séries : `disney-facile`, `disney-mixte`, `films-series-mixte`,
  `musiques-films-series-facile`) : on demande l'œuvre, pas le morceau. Toutes ses questions ont :
  - `music.work` : l'œuvre du morceau (« La Reine des Neiges »), la saga plutôt que l'épisode (« Star Wars ») ;
    jamais importé ;
  - `text` « De quel Disney ? », « De quel film ou de quelle série ? », « De quel jeu vidéo ? » ou « De quelle
    émission ou de quelle série ? » (`WORK_PROMPTS`), `ask` `title` ;
  - des propositions « Œuvre – Auteur ou interprète » (« La Reine des Neiges – Anaïs Delva ») ; l'auteur seulement
    s'il est connu et vérifié, sinon l'œuvre seule (« Koh-Lanta ») : le vrai morceau d'une mauvaise proposition sans
    auteur n'est alors comparé à aucun artiste ;
  - `acceptedAnswers` : l'œuvre d'abord, puis ses autres noms (titre anglais, titre complet, épisode courant) ;
    le titre du morceau reste accepté par `music.title` et `music.titleAliases` ;
  - `decoyTracks` : le vrai morceau « Titre – Artiste » de chaque mauvaise proposition, la clé étant la proposition
    affichée (« Tarzan – Frédérique Tirmont » → « Toujours Dans Mon Coeur – Frédérique Tirmont ») ; même artiste que
    la proposition ; jamais importé. `npm run music:decoys` vérifie ces morceaux-là chez Deezer.

  Le build y contrôle aussi : la bonne proposition affiche `music.work` ; jamais deux fois la même œuvre dans une
  question (pas non plus deux films d'une même saga : on les écarte à la rédaction) ; une œuvre dans 2 questions au
  plus du blind test ; les règles de variété (titres et artistes uniques, mauvaise proposition jamais bonne réponse
  d'un autre blind test) portent sur le vrai morceau, pas sur l'œuvre affichée. Une mauvaise proposition ne doit
  jamais pouvoir être vraie : le morceau entendu ne doit appartenir à aucune œuvre proposée (chanson reprise dans
  une suite ou une série : « Never Ending Story » est aussi dans Stranger Things).
- Alias (`titleAliases`, `artistAliases`) pour la Réponse libre : titre sans « feat. » ni parenthèses,
  autres noms de l'artiste (« Puff Daddy » pour « Diddy »). Casse, accents, article et petites fautes sont
  déjà tolérés.
- On ne stocke que des identifiants et des métadonnées : ni audio, ni lien d'extrait (ils expirent ; l'hôte
  les demande à Deezer au salon).

### Vérification des morceaux (dans `content/`)

1. `npm run music:lookup -- <quizId>` : cherche chaque morceau chez Deezer et écrit
   `music-check/<quizId>.json` (identifiant, titre et artiste affichés, album, extrait, paroles explicites,
   alternatives) et sa version lisible `.md`. Pour choisir une alternative : la copier dans `found`.
2. `npm run music:verify -- <quizId> [<quizId>…]` : coche `verified: true` avec `verifiedBy: "auto"` seulement
   si TOUS les contrôles passent : artiste et titre identiques à ceux affichés par Deezer, sans tenir compte
   des accents ni de la casse (tout autre écart est signalé ; les mentions du même enregistrement sont
   acceptées : « feat. », « Remastered », « Radio Edit », bande originale d'un film),
   version originale (ni live ni remix), extrait présent, paroles non explicites, extrait qui tient dans le
   minuteur. Sinon, la raison est affichée : remplacer le morceau.
3. `npm run music:review -- <lot> <quizId> [<quizId>…]` : écrit `docs/relecture-lot-bt-<lot>.md` (rank du
   morceau, fans de l'artiste, date de vérification, extrait, paroles, qui a vérifié, 5 morceaux à écouter en
   priorité) et signale un « Impossible » hors règle (rank de 200 000 ou plus, artiste sous 50 000 fans). Rank
   et fans changent avec le temps : ils ne sont écrits que dans la relecture, jamais dans le contenu publié.
   Relancer le script pour revérifier un « Impossible ». (Les relectures BT-1 à BT-5 ont été écrites par
   l'ancien `music:fans`, sans rank.)
4. `verifiedBy: "listened"` signifie **« approuvé par Loann »** (après écoute d'un échantillon ou relecture
   du lot) ; « auto » : contrôles automatiques passés, pas encore approuvé. Un morceau est coché `verified`
   dès que les contrôles automatiques passent ; Loann écoute un échantillon. Sans `verifiedBy` : morceau
   vérifié à l'écoute avant ce champ. Lots BT-1 à BT-5 : approuvés par Loann (octobre 2026).
5. `npm run build` : n'importe qu'un blind test dont tous les morceaux sont vérifiés.

```json
{
  "id": "annees-90-2",
  "gameType": "blindTest",
  "title": "Années 90 : le retour",
  "theme": "Musique",
  "description": "Dix tubes des années 90 à reconnaître dès les premières notes.",
  "audience": "all",
  "poster": "violet",
  "icon": "cassette",
  "genre": "pop",
  "decade": 1990,
  "level": "medium",
  "addedAt": "2026-10-20",
  "reviewStatus": "à relire",
  "questions": [
    {
      "id": "a92-01",
      "text": "Quel artiste ?",
      "ask": "artist",
      "options": ["Te garder près de moi – Alliage", "Partir un jour – 2Be3", "Raide dingue de toi – G-Squad", "Je te donne – Worlds Apart"],
      "correctIndex": 1,
      "acceptedAnswers": ["2Be3"],
      "difficulty": 2,
      "music": { "artist": "2Be3", "title": "Partir un jour", "startS": 5, "artistAliases": ["2 Be 3"] }
    }
  ]
}
```

## Blur : images

Tout se passe sur le PC, dans `content/` (FFmpeg installé, `npm ci` une fois). Rien n'est publié.

1. **Ajouter** : `npm run images:add -- "<adresse de la page source>" --id=ge-petra --theme="Géographie"`.
   Sources : Wikimedia Commons (page `File:…`), Met, Rijksmuseum. La licence est lue sur la source : domaine public, CC0 et CC BY
   seulement. Image refusée sous 3 580 px de large après recadrage.
   Plusieurs images : `--list=<fichier.json>`, un tableau de `{ "url", "id", "theme" }` et, au choix, `options`,
   `authors`, `correctIndex`, `acceptedAnswers`, `difficulty`, `visibleClue`, `reason`, `focus` (`{ "x": 0.5, "y": 0.5 }`).
2. **Contrôler** : `npm run images:review`, puis ouvrir `http://localhost:5190`. Les images à contrôler ou à re-valider sont en tête, puis celles à terminer, puis les approuvées. Cadrage, point et force du départ, propositions,
   licence, cinq cases à cocher. Changer l'image ou les propositions après l'approbation l'annule.
3. **Fabriquer** : `npm run images:build` (`-- --approved-only` : sans attendre les images pas encore contrôlées).
   Avant : `npm run build`. Images, crédits et `_headers` dans `C:\dev\images-publiees\` ; catalogue complet dans
   `import-lancement/` (ignoré par Git). Adresse des images : `images-host.json`, nulle part ailleurs.
   Mise en ligne : `docs/images-en-ligne.md`.
4. **Revérifier** les sources et les licences en ligne : `npm run images:check`.

- Propositions : 40 caractères au plus, 32 conseillés (au-delà, la TV réduit le texte). Avec un auteur : 28 au plus.
- **Mauvaises propositions proches** (moyenne et difficile) : œuvres du même artiste, à défaut du même mouvement et de la même époque ;
  ailleurs, même catégorie, même région, même époque ou même famille. De vraies réponses distinctes, jamais une autre version, un détail
  ou un autre nom de la bonne. Une seule réponse juste, vérifiable dans une source. Facile : propositions plus variées.
- **Sans risque de droits** : ni personne vivante reconnaissable, ni affiche ou pochette protégée, ni film ou série récents, ni personnage de
  fiction, ni marque. Personnes, artistes et architectes : morts depuis plus de 70 ans. Sujets proposés : `docs/blur-sujets.md`.
- **Équité** (moyenne et difficile) : l'image montre au moins un indice qui permet à une personne informée de départager la bonne
  réponse des trois autres ; sinon, changer les propositions ou l'image. `visibleClue` (obligatoire à ces niveaux, 160 caractères au
  plus) décrit cet indice. Affiché sur la page de contrôle, jamais dans le jeu ; le changer n'annule pas l'approbation.
- `authors` (facultatif, œuvres d'art seulement) : les quatre auteurs, dans l'ordre des propositions, nom d'usage, 18 caractères au
  plus. Les quatre ou aucun : la page et la fabrication refusent une fiche incomplète. Le jeu reçoit « Titre – Auteur ».
- Question : toujours « Qu’est-ce que c’est ? », écrite par le script, jamais à saisir.
- `shortTitle` (facultatif, 60 caractères au plus) : titre court du crédit sur la TV, à remplir quand le titre officiel est très long
  (la page le signale). Le titre complet reste dans « À propos et crédits ». Le changer n'annule pas l'approbation.
- `shortTitleToCheck: true` (facultatif) : titre court proposé mais pas encore contrôlé. Il n'est pas publié (le titre complet le
  remplace) tant que Loann n'a pas touché « Il est juste » dans la page de contrôle.
- Fiches : `image-check/<id>.json` ; preuves de licence : `image-check/preuves/<id>.json`. Versionnées.
- Originaux : `C:\dev\images-originales\`, hors du dépôt, jamais commités, **à sauvegarder**.

## Après rédaction

1. Déposer le fichier dans `content/quizzes/`, puis `npm run build` dans `content/` (il signale les erreurs).
2. Réimporter **`/quizzes` puis `/questions`** dans la console Firebase (jamais la racine).
