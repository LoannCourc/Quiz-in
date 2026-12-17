# Plan : 5e jeu « Blur »

Mis à jour le 17 décembre 2026. **Le jeu se joue de bout en bout sur le PC** (étapes 0 à 8, branche locale `prototype-recul`, rien de publié ni déployé). Les règles du jeu sont dans `docs/spec.md`, section 23, qui fait foi en cas d'écart. Les 80 images du lancement sont approuvées. **Prochaines étapes : l'essai en famille (10.5), puis la mise en production (partie 13).**

« Non vérifié » signale ce qui n'a pas pu être confirmé. Ce document n'est pas un avis juridique.

## Mise en production : l'ordre en 10 lignes

Rien n'est lancé. Détail, commandes et retours en arrière : partie 13. Les temps sont les tiens, hors attente.

1. **Sauvegarder** et noter l'état de départ (blind test à `true`) : 20 min.
2. **Fusionner** dans `main` en un seul commit propre, puis push : 45 min.
3. **Refaire les images et le catalogue** depuis `main` : 15 min.
4. **Règles de la base** : 10 min.
5. **TV**, puis une partie sur la box : 30 min.
6. **Site des joueurs** : 15 min.
7. **Images** chez Cloudflare, puis **catalogue** dans la console : 30 min.
8. **Fabriquer la 1.4.0** et contrôler les deux fichiers : 30 min, plus l'attente des builds.
9. **Ouvrir Blur**, l'envoyer aux testeurs (test interne, TestFlight) et le tester : 1 h 30.
10. **Stores** : fiches, notes et vidéo pour les examinateurs, envoi en examen, puis publication (Android par paliers, iOS à la main) : 4 h, plus 1 à 7 jours d'attente et 10 min de surveillance par jour pendant une semaine.

**Avant la ligne 1 :** la soirée en famille (10.5). **Avant la ligne 9 :** ta relecture du paragraphe sur Cloudflare (13.13, 10d). Avant la publication, seuls les testeurs et les examinateurs voient Blur, et il peut être fermé à tout moment.

## 1. Résumé

| Sujet | Choix |
|---|---|
| Faisabilité | Le zoom tient sur la box : à × 6, 46 images par seconde en moyenne, jamais une seconde sous 39. |
| Technique | Deux petites images par question : l'image entière, et un gros plan net au départ. |
| Lancement | Choix multiple, solo et équipes, huit thèmes, 80 images (10 par thème). |
| Plus tard | Saisie libre, images en hauteur, badges propres au jeu. |
| Moteur | La question classique, avec une image lisible par la TV seulement. |
| Ouverture | Interrupteur `config/zoomEnabled`, fermé par défaut. |
| Hébergement | Cloudflare Workers, choisi par Loann (6.3 et 6.5). |

**Trois points à garder en tête :**

1. **« Blur » est gardé comme nom du jeu dans Quiz'in**, avec des précautions, car un jeu de soirée porte déjà ce nom. Voir 11.4.
2. **Le cadre mesure 1 122 × 712 pixels.** Toutes les images seront recadrées à ce format. Voir 3.4.
3. **Un départ à × 6 demande un original d'au moins 3 920 × 2 485 px après recadrage.** Voir 3.3.

## 2. Décisions validées par Loann

| Sujet | Décision |
|---|---|
| Accueil | Liste de 5 lignes, Blur en dernier. Sous-titre « Choisis un jeu pour commencer. » supprimé. |
| Phrase du jeu | « Trouve l'image avant les autres. » |
| TV | Disposition A du prototype : image à gauche ; à droite, question et chrono, puis les 4 propositions. |
| Question | Toujours « Qu'est-ce que c'est ? » |
| Chrono | En secondes, dans l'anneau. |
| Affichage des points | Jamais pendant une question, ni sur la TV ni sur les téléphones. Seulement sur l'écran de résultat du téléphone, au classement et à la fin. |
| Avatars | Réduits en bas de l'écran (environ 76 px au lieu de 110). |
| Propositions | 4, sur une ou deux lignes, 40 caractères au plus. Limite vérifiée, voir 3.5. |
| Téléphone | Les 4 boutons actuels. Pendant la réponse, seule la barre qui rétrécit indique le temps : ni secondes, ni points. |
| Nombre d'images | 10, 15 ou 20, comme le Bluff. |
| Durée | 20 s en choix multiple, 30 s en saisie libre. |
| Réponse | Un seul essai par joueur et par image. |
| Équipes | Chaque membre a son essai ; l'équipe garde la bonne réponse la plus rapide. Chaque mauvaise lettre différente retire 25 % des points de la manche (voir 4.4). |
| Cadre de l'image | 1 122 × 712 px. |
| Contenu au lancement | 80 images, 10 par thème. Les parties de 15 ou 20 images combinent des thèmes (voir 5.1). |
| Thèmes | Les huit thèmes actuels. |
| Portraits peints anciens | Acceptés. Tableaux célèbres en Culture générale, personnages historiques en Histoire. |
| NASA | Exclue au lancement. |
| Technique | Variante 4 uniquement, fichiers de 1 600 px. Variantes 2 et 3 abandonnées. |
| Grossissement de départ | × 6 par défaut. |
| Départ du zoom | Direct par défaut. Le départ immobile de 0,6 s reste une constante du code (`ZOOM_HOLD_MS`), jamais proposée au joueur, au cas où une autre box en aurait besoin. |
| Taille des originaux | Départ réduit automatiquement de × 6 à × 5, puis refus avec un message clair (voir 3.3). |
| Nom | « Blur », nom du jeu dans Quiz'in seulement, jamais celui de l'application (voir 11.4). Écrit à un seul endroit (`shared/zoom.ts`). Le code utilise l'identifiant neutre `zoom`. |

## 3. Mesures sur la box et réglages de l'image

### 3.1 Première passe : ce que disent les chiffres

| Variante | Plein écran : moyenne, pire seconde, blocage | Disposition A : moyenne, pire seconde, blocage |
|---|---|---|
| 0. Image fixe | 43, 3, 803 ms | 48, 4, 985 ms |
| 1. Continue, grande image | 37, 3, 849 ms | 46, 19, 456 ms |
| 2. Paliers | 32, 5, 1 024 ms | 37, 4, 984 ms |
| 3. Canvas | 11, 5, 395 ms | 24, 9, 485 ms |
| **4. Deux petites images** | **42, 24, 341 ms** | **47, 26, 380 ms** |

- **La « pire seconde » ne mesure pas le zoom.** L'image fixe ne bouge pas et tombe pourtant à 3 ou 4. Le compteur démarre juste avant la pose de l'image à l'écran : il compte donc, très probablement, le gel de cette pose.
- **Le zoom lui-même coûte très peu.** La variante 4 perd 1 image par seconde par rapport à l'image fixe, dans les deux dispositions.
- **Les petites images réduisent le gel** : 341 à 380 ms, contre 803 à 985 ms avec la grande image fixe.

**La variante 4 passe-t-elle le critère de 30 images par seconde, une fois l'image prête ?**

- **En moyenne, oui**, avec de la marge : environ 43 en plein écran et 48 en disposition A si on retire la pire seconde.
- **Pour chaque seconde, c'est probable, mais pas prouvé.** Un gel de 341 à 380 ms suffit à lui seul à faire descendre une seconde vers 28 ou 29, et la pire seconde mesurée est à 24 ou 26. Le compteur n'a gardé ni le moment de cette seconde, ni le nombre de secondes sous 30.

### 3.2 Méthode de la deuxième passe, en trois phases

| Phase | Début et fin | Ce qu'on relève | Réussite |
|---|---|---|---|
| 1. Pose | De la demande d'affichage jusqu'à 10 images de suite espacées de moins de 50 ms | Durée, plus long gel | Moins de 600 ms |
| 2. Zoom | De la fin de la pose (et du départ immobile) jusqu'à l'image entière | Moyenne, pire seconde glissante, nombre de secondes sous 30, plus long gel | **Aucune seconde sous 30.** Un gel de plus de 250 ms est à surveiller |
| 3. Image entière | Jusqu'à la fin du chrono | Moyenne | Pour comparaison |

Si la pose dépasse 3 s, la mesure affiche un échec : elle ne cache donc jamais un zoom qui n'atteint pas un rythme régulier.

L'image suivante sera téléchargée et décodée dès la révélation.

Limite : ce compteur observe la page, pas directement l'écran. Ton ressenti reste un critère.

### 3.3 Grossissement de départ et taille minimale des originaux

Pour un départ à × Z, l'échange des deux images se fait à × √Z. La netteté est alors la même au départ et au moment de l'échange. Le gros plan, large de 1 600 px, couvre 1/√Z de la largeur de l'image : l'original recadré doit donc mesurer au moins **1 600 × √Z** pixels de large.

| Départ | Largeur minimale | Hauteur minimale | Agrandissement le plus fort à l'écran |
|---|---|---|---|
| × 5 | 3 578, arrondi à **3 580 px** | **2 270 px** | × 1,57 |
| × 5,5 | 3 753, arrondi à 3 760 px | 2 380 px | × 1,64 |
| **× 6 (par défaut)** | 3 919, arrondi à **3 920 px** | **2 485 px** | × 1,72 |

- **Les estimations de Loann (3 900 et 3 600 px) sont justes.**
- **La hauteur compte aussi**, et la taille se mesure **après recadrage** au format 1,577. Une photo 16:9 doit faire environ 4 420 px de large pour × 6, car on lui coupe les côtés. Une photo 3:2 ou 4:3 de 3 920 px suffit.
- Ces minimums acceptent un agrandissement de × 1,72 à l'écran. Sans aucun agrandissement, il faudrait 6 732 px pour × 6.
- L'essai jugé parfait à × 6 utilisait « Blé », dont l'original recadré fait 3 776 px : un peu sous le minimum (agrandissement × 1,78). Le minimum garde donc une petite marge.

**Contrôle à l'import : réduire le départ automatiquement, puis refuser.** Le champ `zoom` existe déjà pour chaque image : le script le calcule, aucun champ `zoomMax` à ajouter.

```
largeur utile = min(largeur, hauteur × 1,577), après recadrage
zoom = min(6, (largeur utile ÷ 1 600)²), arrondi au dixième inférieur
```

| Largeur utile | Résultat |
|---|---|
| 3 920 px ou plus | Accepté, départ à × 6 |
| 3 580 à 3 919 px | Accepté, départ réduit entre × 5 et × 5,9, signalé dans la page de contrôle |
| Moins de 3 580 px | **Refusé** |

Message de refus : « Image trop petite : 3 200 × 2 028 px après recadrage. Il faut au moins 3 580 × 2 270 px (départ × 5), idéalement 3 920 × 2 485 px (départ × 6). »

- Loann peut baisser `zoom` pour une image trop difficile, jamais dépasser le maximum calculé. Le build refait le calcul et bloque une valeur trop haute.
- Le script n'agrandit jamais un original.

**Est-ce réaliste ?** Tailles relevées le 15 décembre 2026 sur de petits échantillons : des ordres de grandeur, pas des statistiques.

| Source | Images mesurées | Assez grandes pour × 6 | Assez grandes pour × 5 |
|---|---|---|---|
| Met, tableaux célèbres (paysages) | 35 | 20 % | 43 % |
| Met, sculptures | 43 | 26 % | 33 % |
| Met, objets célèbres | 36 | 17 % | 22 % |
| Met, instruments | 32 | 13 % | 16 % |
| Rijksmuseum, tableaux | 30 | 60 % | 67 % |
| Rijksmuseum, mobilier | 30 | 83 % | 83 % |
| Commons, bâtiments, licence admise | 47 | 66 % | 77 % |
| Commons, cuisine, licence admise | 22 | 45 % | 59 % |
| Commons, sport, licence admise | 16 | 56 % | 63 % |
| Commons, instruments, licence admise | 12 | 0 % | 0 % |
| Commons, tout CC0 sans tri | 200 | 8 % | 13 % |

Pour Commons, sauf la dernière ligne, seules les « Quality images » ont été regardées. Les animaux n'ont pas pu être mesurés (une seule image sous licence admise).

- **Rijksmuseum et « Quality images » de Commons : réaliste.** Environ une image sur deux ou plus convient.
- **Met : possible, mais 4 images sur 5 seront écartées** à × 6.
- **Musique : le thème le plus difficile.** Les instruments sont souvent trop petits au Met et sur Commons.
- **Effet de × 6 sur la recherche des 80 images : faible.** Le tri par taille est automatique, avant que Loann voie l'image. Son temps ne change pas (5 à 7 h). Passer de × 5 à × 6 n'écarte aucune image de plus, puisque le départ se réduit tout seul. Il faudra surtout parcourir plus de candidates : prévoir 30 à 60 min de plus de mon côté.

### 3.4 Format du cadre

Mesuré sur le prototype validé, à 1 920 × 1 080 : **1 122 × 712 px, soit un rapport de 1,577**. Les bandes actuelles viennent de là.

- La taille du cadre sera **fixée** (37,4 × 23,7 rem) au lieu de dépendre du texte voisin. Un test bloquera tout écart.
- Une seule constante, `ZOOM_FRAME_RATIO`, servira à la TV et au script d'import.
- L'image entière et le gros plan feront chacun 1 600 × 1 014 px.
- Format confirmé par Loann.
- **Conséquence : une image en hauteur perd plus de la moitié de sa surface.** Un portrait en pied ou une tour deviennent souvent inutilisables. Mieux vaut des originaux en largeur.

### 3.5 Limite de 40 caractères

Essai sur le prototype, quatre propositions de même longueur, équivalent 1 920 × 1 080 :

| Longueur des propositions | Lignes | Taille du texte |
|---|---|---|
| 16 | 1 | 47 px |
| 28 | 2 | 43 px |
| 32 | 2 | 41 px |
| 36 | 2 | 35 px |
| **40** | **2** | **32 px** |
| 40, mots très longs | 2 | 32 px |
| 40, capitales très larges (cas extrême) | 3 | 24 px |

**40 caractères tiennent, sans débordement : la limite peut être fixée.** Je conseille de viser 32 caractères ou moins, car le texte reste alors nettement plus gros. Le contrôle du contenu refusera plus de 40 et avertira au-delà de 32. Essai fait dans Chrome sur PC, pas sur la box.

### 3.7 Auteur sous le titre : limite de 28 caractères

Quatre propositions « titre + auteur », 1 920 × 1 080, Chrome et Chromium 92, avec 8 et 20 joueurs :

| Titre | Question | Révélation |
|---|---|---|
| 20 caractères | 37 px | 33 à 36 px |
| 22 à 28 caractères, sur deux lignes | 35 à 39 px | 34 à 36 px |
| 32 caractères | 35 à 37 px | Ne tient plus (trois lignes) |

- **Limite retenue : 28 caractères pour le titre, 18 pour l'auteur** (« Léonard de Vinci » en fait 16). « La Liberté guidant le peuple » fait exactement 28.
- L'auteur fait toujours 72 % de la taille du titre. Taille minimale : 32 px à la question, 29 px à la révélation.
- Sans auteur, la limite reste 40 (32 conseillés).

### 3.6 Résultats de la deuxième passe (étape 0)

Mesures de Loann : Bbox 4K, variante 4 « Deux petites images », mode allégé, page 959 × 539 × 2, deux passages par réglage, le pire est gardé.

| Réglage | Pose | Gel de pose | Zoom (images/s) | Pire seconde | Secondes sous 30 | Gel du zoom | Image entière | Résultat |
|---|---|---|---|---|---|---|---|---|
| × 4, 1 280 px, direct | 24 ms | 24 ms | 48 | 41 | 0 | 40 ms | 50 | RÉUSSI |
| × 5, 1 600 px, direct | 16 ms | 16 ms | 46 | 42 | 0 | 43 ms | 50 | RÉUSSI |
| × 5, 1 600 px, immobile | 590 ms | 541 ms | 47 | 41 | 0 | 42 ms | 50 | RÉUSSI |
| **× 6, 1 600 px, direct** | **20 ms** | **20 ms** | **46** | **41** | **0** | **49 ms** | **50** | **RÉUSSI** |
| × 6, 1 600 px, immobile | 553 ms | 506 ms | 46 | 41 | 0 | 40 ms | 50 | RÉUSSI |

Boucle longue, 34 passages à × 6 direct : tous les passages relevés sont RÉUSSI, zoom 46 à 47 images/s, pire seconde 39 à 41, gel 39 à 47 ms.

**Conclusions de Loann** : × 6 est le bon niveau, car on trouve tout de suite quand on connaît et on cherche un moment sinon. Aucun saut visible au départ, échange des deux images invisible.

**Départ direct retenu** : l'immobilité retarde la première seconde alors que les points récompensent la rapidité, et le gel de pose en direct n'est que de 20 ms.

Le banc d'essai garde ses anciens réglages par défaut. × 6 et le départ direct deviendront les valeurs du jeu à l'étape 2.

## 4. Intégration dans le moteur

### 4.1 Principe

- Dans le catalogue : nouveau type de jeu `zoom`.
- Pendant la partie : mode de réponse `choice`, comme le Quiz, plus un réglage public `settings/images: true`. **Pas de mode de réponse `zoom`**, car une ancienne application de joueur ne saurait pas l'afficher.
- Une question est une `Question` ordinaire avec un champ `image`.
- « Un seul essai » existe déjà dans les règles de la base.
- Le joueur n'apprend qu'à la révélation s'il avait juste, sinon il renseignerait ses voisins.
- Pas d'option Rapidité : les points dépendent déjà du temps. Pas de Contrôle en choix multiple.

### 4.2 Données et règles de la base

- `sessions/{code}/tvImages/{index}` : adresses des deux fichiers, point de zoom, zone du gros plan, grossissement. Écrit par l'hôte ; lu par l'hôte et la TV présente seulement, comme `nextAudio`.
- L'hôte n'y garde que l'image en cours et la suivante.
- `reveal/image` : titre, auteur, licence et source, pour afficher le crédit à la révélation.
- `settings/images` : simple valeur `true`.
- `cancelledImages/{index}` (lu par tous), `streakBefore/{uid}` (hôte seul), `reveal/teamErrors/{équipe}` (0 à 3).
- `questionCount` : une image de plus quand l'hôte annule l'image en cours, une fois par image.
- Statistiques : mode `zoom` ajouté.
- **Règles écrites et testées sur l'émulateur (étape 3), pas déployées.** Détail et limites : spec, section 23.

**Limites connues acceptées par Loann** (limites connues acceptées, à rouvrir seulement si de la triche apparaît ; la vraie correction demande Blaze, exclu tant qu'une solution stable n'existe pas) :
1. Le catalogue `questions/` est lisible par tout compte connecté : un joueur averti pourrait y chercher la réponse.
2. Un tricheur peut se faire passer pour une TV depuis un second navigateur, et lire l'adresse de l'image.

Le dépôt GitHub est public : les noms de fichiers ne contiennent donc jamais la réponse.

### 4.3 Points

```
points = arrondi(1000 − 900 × borne(temps / durée, 0, 1))      réponse fausse ou absente : 0
```

| Réponse à | 0 s | 2 s | 5 s | 10 s | 15 s | 20 s |
|---|---|---|---|---|---|---|
| Points (20 s) | 1 000 | 910 | 775 | 550 | 325 | 100 |

- Le temps se mesure avec l'heure du serveur : 100 ms de réseau coûtent environ 5 points.
- **Pause** : la reprise décale le chrono, donc une réponse donnée avant la pause gagnerait des points. Les points déjà acquis seront figés au moment de la pause (champ existant `fullPoints`). L'image est cachée pendant la pause.

### 4.4 Équipes

**Règle de Loann** : chaque membre a sa propre tentative. L'équipe garde sa bonne réponse la plus rapide. Chaque **mauvaise lettre différente** touchée par l'équipe retire 25 % des points de la manche.

```
points de l'équipe = arrondi(points de la bonne réponse la plus rapide × (1 − 0,25 × mauvaises lettres différentes))
aucune bonne réponse : 0
```

| Mauvaises lettres différentes | Points gardés |
|---|---|
| 0 | 100 % |
| 1 | 75 % |
| 2 | 50 % |
| 3 (maximum, car il n'y a que 4 propositions) | 25 % |

**Exemples** (bonne réponse : B, durée 20 s)

1. Équipe de 3. B à 5 s (775 points), B à 8 s, C à 6 s. Une mauvaise lettre : 775 × 75 % = **581 points**.
2. Équipe de 6. B à 2 s (910 points), quatre fois C, une fois D. Deux mauvaises lettres : 910 × 50 % = **455 points**. En comptant chaque erreur, elle serait tombée à 0.
3. Équipe de 4 qui touche A, B, C et D dès l'apparition de l'image. Trois mauvaises lettres : 1 000 × 25 % = **250 points**.

**Précisions**
- Toutes les mauvaises lettres de la manche comptent, même touchées après la bonne réponse.
- Ne pas répondre n'est pas une erreur.
- Les scores individuels ne changent pas.
- Une réponse envoyée compte même si son auteur se déconnecte ensuite.
- Les textes actuels sur la moyenne d'équipe seront remplacés pour Blur.
- Consigne : « Mettez-vous d'accord : chaque mauvaise lettre différente coûte 25 % des points à l'équipe. »

**La triche « une lettre chacun » est-elle fermée ?** Oui pour quatre lettres. L'équipe est sûre de marquer, mais 250 points au plus : exactement ce que rapporte en moyenne un seul coéquipier qui répond au hasard.

**Équipes de 5 joueurs ou plus : réglé.** Le frein ne dépasse jamais trois mauvaises lettres. Une bonne réponse garde donc toujours au moins 25 % des points, quel que soit le nombre de joueurs.

**Deux limites restantes**

1. **Se répartir deux ou trois lettres reste un peu rentable quand personne ne sait.**

   | Lettres différentes touchées au hasard | Chance d'avoir la bonne | Points gardés | Moyenne, réponse immédiate |
   |---|---|---|---|
   | 1 | 25 % | 100 % | 250 |
   | 2 | 50 % | 75 % | **375** |
   | 3 | 75 % | 50 % | **375** |
   | 4 | 100 % | 25 % | 250 |

   Une équipe d'accord sur la bonne réponse fait mieux jusqu'à 13,9 s. Pour fermer complètement ce trou, il faudrait garder 50 %, 33 % et 25 %, ce qui punit plus durement une erreur honnête. **Décision de Loann : la règle 75, 50, 25 est gardée et cette limite est acceptée.** À observer pendant l'essai en famille : des équipes se répartissent-elles les lettres sans regarder l'image ?
2. **Une équipe plus nombreuse garde plus de chances d'avoir la bonne réponse et d'être rapide.** Le frein ne corrige pas cet avantage. Il faut des équipes de tailles proches, ce que fait déjà le tirage équilibré.

### 4.5 Zoom

```
avancement    = borne(temps / (0,85 × durée), 0, 1)
grossissement = Z ^ (1 − avancement)          Z = champ « zoom » de l'image, 6 par défaut
```

- La vitesse de recul paraît régulière à l'œil. L'image entière reste visible pendant les 15 % de temps restants.
- La fenêtre ne sort jamais de l'image (calcul déjà testé dans `shared/zoom.ts`, départ immobile facultatif compris).
- La position dépend toujours de l'heure du serveur : une TV rechargée reprend au bon endroit.

### 4.6 Image en retard ou illisible

Tous les joueurs regardent la même TV : un retard de l'image est donc le même pour tous. Pour le lancement, l'attente par l'hôte prévue dans l'ancien plan est retirée :

- L'image suivante se prépare dès la révélation, la première pendant le salon.
- Image en retard : la TV affiche « L'image arrive… », puis l'image au bon niveau de zoom.
- Image illisible : la TV affiche « Image indisponible » et l'hôte utilise « Annuler l'image » (spec 23, jusqu'à 2 images de réserve jouées à la fin).
- Le lancement est refusé sans TV présente.

## 5. Modèle de données

Un fichier par thème, `content/quizzes/zoom/zoom-<theme>.json`, dans le circuit actuel : JSON, `npm run build`, import dans la console par Loann. Exemple de format seulement : ses textes ne sont pas vérifiés, et les champs habituels d'une fiche (description, public, date…) sont omis.

```json
{
  "id": "zoom-histoire",
  "gameType": "zoom",
  "title": "Histoire",
  "theme": "Histoire",
  "questions": [
    {
      "id": "zh-01",
      "text": "Qu'est-ce que c'est ?",
      "options": ["Temple égyptien", "Temple grec", "Pyramide maya", "Temple d'Angkor"],
      "correctIndex": 0,
      "acceptedAnswers": ["temple égyptien", "temple de Dendour"],
      "difficulty": 2,
      "image": {
        "full": "a3f9c1e07b52.webp",
        "detail": "5be2107fd3c8.webp",
        "focusX": 0.31,
        "focusY": 0.42,
        "detailArea": { "x": 0.106, "y": 0.216, "width": 0.408, "height": 0.408 },
        "zoom": 6,
        "credit": {
          "title": "The Temple of Dendur",
          "author": "Inconnu",
          "license": "CC0-1.0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
          "sourceName": "The Metropolitan Museum of Art",
          "sourceUrl": "https://www.metmuseum.org/art/collection/search/547802",
          "modified": true
        }
      }
    }
  ]
}
```

- `zoom` est calculé par le script d'import d'après la taille de l'original (3.3), 6 au plus. Cette œuvre ne sert ici que d'exemple de format : son original est trop petit et serait refusé.
- `full` et `detail` sont nommés d'après une empreinte du contenu : le nom ne révèle rien, et un fichier modifié change de nom.
- `acceptedAnswers` est rempli dès le départ, pour la saisie libre plus tard.
- L'adresse de l'hébergeur est écrite à un seul endroit du build. En changer ne demande aucune mise à jour de l'appli.
- Le tirage de 10, 15 ou 20 images réutilise le mécanisme existant : images jamais jouées d'abord.
- **Nombre d'images** : 80 au lancement, soit 10 par thème. Pour l'essai en famille, 40 images suffisent (5 par thème, en mélange).
- **Portraits peints** : tableaux célèbres en Culture générale, personnages historiques en Histoire.
- Les thèmes Cinéma, Musique et Sport seront les plus difficiles : ni affiche, ni marque, ni personne reconnaissable. Il reste les objets, les lieux et les instruments.

### 5.1 Nombre d'images et thèmes choisis

| Thèmes choisis | Images disponibles | 10 | 15 | 20 |
|---|---|---|---|---|
| Un seul | 10 | Oui | Grisé | Grisé |
| Deux ou plus | 20 ou plus | Oui | Oui | Oui |
| « Mélange » (les huit) | 80 | Oui | Oui | Oui |

**Un seul thème choisi, avec 15 ou 20 images demandées :**

- 15 et 20 sont grisés, avec la raison : « Ce thème n'a que 10 images. Ajoute un thème pour en jouer 15 ou 20. »
- Si l'hôte avait choisi 20 puis retire des thèmes, le choix repasse à 10 **à l'écran**, avant de créer la partie. Jamais de partie raccourcie en silence. Le Bluff fonctionne déjà ainsi.
- L'appli n'ajoute jamais un autre thème d'elle-même et ne montre jamais deux fois la même image dans une partie.
- Les images se répartissent à parts égales entre les thèmes choisis. Exemple : 15 images sur deux thèmes donnent 8 et 7.
- Le calcul suit le nombre réel d'images : ajouter des images à un thème débloque 15 puis 20, sans mise à jour de l'appli. Un thème qui passe sous 10 images reste jouable en mélange seulement.
- Rejouer le même thème seul montre les mêmes 10 images. En « Mélange », 80 images font 4 parties de 20 sans répétition sur le même téléphone.

## 6. Hébergement sans offre Blaze

### 6.1 Poids mesuré

Six images réelles (quatre du Met, deux de la NASA pour la mesure seulement), recadrées au format du cadre, converties en deux fichiers WebP de 1 600 px, départ à × 5 :

| Minimum | Moyenne | Maximum |
|---|---|---|
| 188 ko | **456 ko** | 1 031 ko |

Les peintures très texturées pèsent le plus lourd. Trois des six originaux étaient trop petits pour × 5 : la vraie moyenne sera sans doute un peu plus haute. À refaire sur les 50 premières images.

Les 10 images d'essai de l'étape 4, départ entre × 5,4 et × 6 : **560 ko en moyenne** par image (deux fichiers), de 285 ko à 1 260 ko. C'est un quart de plus : les consommations du 6.2 sont à augmenter d'autant.

### 6.2 Consommation estimée

Hypothèse : 15 images par partie, soit 30 fichiers, téléchargés par la TV seulement, sans compter le cache.

| Parties par mois | Requêtes | Moyenne (0,5 Mo) | Haute (1,1 Mo) |
|---|---|---|---|
| 1 000 | 30 000 | 7,5 Go | 16,5 Go |
| 10 000 | 300 000 | 75 Go | 165 Go |
| 100 000 | 3 000 000 | 750 Go | 1,65 To |

### 6.3 Comparatif

| Option gratuite | Stockage et fichiers | Transfert | Carte | 1 000 | 10 000 | 100 000 | Avis |
|---|---|---|---|---|---|---|---|
| **Cloudflare Pages** | [20 000 fichiers, 25 Mio par fichier](https://developers.cloudflare.com/pages/platform/limits/) | [Gratuit et illimité pour les fichiers statiques](https://developers.cloudflare.com/pages/functions/pricing/) | [Non](https://www.cloudflare.com/products/pages/) | Oui | Oui | Oui, réserve | Recommandé au départ, pas retenu |
| Cloudflare Workers (fichiers statiques) | [20 000 fichiers, 25 Mio](https://developers.cloudflare.com/workers/platform/limits/) | [Gratuit et illimité](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | Non vérifié | Oui | Oui | Oui, réserve | **Choisi par Loann** (projet créé). `workers.dev` est [destiné aux projets non critiques](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) |
| Cloudflare R2 | [10 Go](https://developers.cloudflare.com/r2/pricing/) | Sortie gratuite, 10 millions de lectures par mois | Souscription à valider, carte non vérifiée | Oui | Oui | Oui | Plan B ; domaine personnalisé nécessaire, `r2.dev` étant limité en débit |
| Firebase Hosting | [10 Go, 2 Go par fichier](https://firebase.google.com/docs/hosting/usage-quotas-pricing) | 10 Go par mois, et [360 Mo par jour](https://firebase.google.com/pricing) | Non | Limite | Non | Non | **Écarté** |
| GitHub Pages | [1 Go](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | 100 Go par mois, limite souple | Non vérifié | Oui | Limite | Non | Écarté : interdit pour une activité commerciale en ligne |
| Netlify | Non vérifié | [300 crédits, 20 par Go](https://www.netlify.com/pricing/) : 15 Go au plus | Non vérifié | Oui | Non | Non | Écarté |
| Vercel Hobby | Non vérifié | [100 Go](https://vercel.com/docs/plans/hobby) | Non vérifié | Oui | Limite | Non | Écarté : [usage personnel non commercial seulement](https://vercel.com/docs/limits/fair-use-guidelines) |
| jsDelivr | Non vérifié | Non vérifié | Non vérifié | – | – | – | Écarté : conditions illisibles par mon outil |

**Pourquoi pas Firebase Hosting.** Le quota est celui du projet entier, pas du site. La documentation dit qu'après une courte tolérance « your sites will be disabled », jusqu'au mois suivant. Trop d'images couperaient donc aussi la TV, le site des joueurs et le site vitrine. Avec 360 Mo par jour, une cinquantaine de parties de 15 images suffiraient.

**Réserves sur Cloudflare :**
- Ses [conditions du CDN](https://www.cloudflare.com/service-specific-terms-application-services/) permettent de limiter un compte qui sert « a disproportionate percentage of pictures, audio files, or other large files » sans service payant. La plateforme développeur (Pages, Workers, R2) y est citée comme service prévu pour cela, mais l'application à l'offre gratuite reste ambiguë. À faible volume, je juge le risque faible ; à 100 000 parties, demande-leur confirmation écrite.
- Ses [conditions générales](https://www.cloudflare.com/terms/) l'autorisent à suspendre un service gratuit à tout moment.
- L'adresse gratuite `workers.dev` est [prévue pour les projets non critiques](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) ; Cloudflare conseille un domaine à soi en production. Avec Workers, un sous-domaine comme `images.quizin-app.com` demande que [le domaine soit géré par Cloudflare](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) : le simple enregistrement chez OVH ne suffit pas, contrairement à Pages. À décider avant la production, sans urgence : l'adresse se change sans toucher à l'appli.
- La documentation recommande maintenant Workers pour les nouveaux sites statiques.

### 6.4 Le plafond de la base

Estimation, avec des hypothèses à moi : 60 % des parties sur huit soirées du mois, 3 h par soirée, 15 min par partie, 7 appareils.

| Parties par mois | Parties en même temps | Connexions |
|---|---|---|
| 1 000 | 6 | 44 |
| 2 300 | 14 | 100 (**plafond Spark**) |
| 10 000 | 63 | 440 |

Le plan gratuit des images tiendrait, mais pas la base. Au-delà d'environ 2 000 parties par mois tous jeux confondus, l'offre Blaze deviendra nécessaire.

### 6.5 Ce que ça donne avec le poids mesuré

560 ko par image (deux fichiers), téléchargés une fois par la TV :

| Partie | Poids | Firebase Spark, [360 Mo par jour](https://firebase.google.com/pricing) | Firebase Spark, 10 Go par mois | Cloudflare Pages |
|---|---|---|---|---|
| 10 images | **5,6 Mo** | 64 parties par jour | 1 800 parties par mois | Pas de limite de transfert |
| 20 images | **11,2 Mo** | 32 parties par jour | 900 parties par mois | Pas de limite de transfert |

- **Firebase** : ces chiffres supposent que rien d'autre ne consomme le quota. Or il est partagé avec la TV, le site des joueurs et le site vitrine. Un samedi soir réussi peut le dépasser, et tous ces sites seraient coupés ensemble.
- **Cloudflare Pages** : 20 000 fichiers au plus, soit 10 000 images. Les 80 images du lancement font 160 fichiers et environ 45 Mo. Le plus gros fichier mesuré pèse 1 Mo environ, pour 25 Mio permis. Restent les réserves du 6.3 et un compte à créer.
- **Changer d'avis plus tard** est possible : l'adresse des images se trouve dans le contenu importé, pas dans l'appli.

**Décision de Loann (décembre 2026) : Cloudflare Workers avec fichiers statiques.** Mêmes limites que Pages.

## 7. Sources d'images

### 7.1 Tableau

| Source | Copie et redistribution | Modification | Attribution | API | Décision |
|---|---|---|---|---|---|
| **Met** | Oui, commercial compris | Oui | Non exigée, conseillée | Sans clé | **Acceptée** |
| **Rijksmuseum** | Oui, commercial compris | Oui | Souhaitée ; obligatoire en CC BY | Recherche sans clé | **Acceptée**, image par image |
| **Wikimedia Commons** | Selon le fichier | Selon le fichier | Selon le fichier | Oui | **Acceptée** avec filtre strict |
| Smithsonian | Oui pour les images marquées CC0 | Oui | Non exigée | Clé à demander | Acceptée en second, conditions à relire |
| Art Institute of Chicago | Oui pour les images CC0 | Oui | Légende demandée | Sans clé | Licence bonne, **images trop petites** (1 686 px) |
| NASA | Autorisée, sans licence CC0 ni CC BY | Non précisée | Demandée | Sans clé | **Exclue au lancement** (décision de Loann) |
| Openverse | Aucune garantie | – | – | Oui, limitée | Outil de recherche seulement |
| Unsplash | API : lien direct obligatoire | Oui | Oui par l'API | Inadaptée | **Écartée** |
| Pexels | Pas de diffusion « standalone » | Recadrer ne suffit pas | Non vérifié | Non vérifié | **Écartée** |
| Pixabay | Pas de diffusion « standalone » | Recadrer ne suffit pas | Non vérifié | Clé, pas de téléchargement massif | **Écartée** |

### 7.2 Clauses

**Met** ([conditions](https://www.metmuseum.org/policies/terms-and-conditions), [Open Access](https://www.metmuseum.org/hubs/open-access), [API](https://metmuseum.github.io/))
> « the Museum makes those Materials available for any purpose, including commercial and noncommercial use, free of charge and without requiring permission »

> « Anyone can download, share, and remix images »

API sans clé, 80 requêtes par seconde au plus, recherche par l'adresse `v1.1/search` (l'ancienne `v1/search` a été supprimée le 1er octobre 2026), champ `isPublicDomain`. Pas de garantie sur les droits de tiers. Essai du 15 décembre : quatre œuvres récupérées, entre 1 959 et 4 000 px de large.

**Rijksmuseum** ([politique](https://data.rijksmuseum.nl/policy/), [recherche](https://data.rijksmuseum.nl/docs/search), [images](https://data.rijksmuseum.nl/docs/iiif/image))
> « can be freely used, including for commercial purposes, without needing to request permission »

Domaine public, CC0 ou CC BY 4.0 selon l'objet, et certaines œuvres restent protégées. Recherche : « No API key is needed. » Le service d'images marche aussi sans clé (vérifié le 15 décembre 2026).

**Wikimedia Commons** ([réutilisation](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia), [licences](https://commons.wikimedia.org/wiki/Commons:Licensing))
> « the Wikimedia Foundation does not provide any warranty regarding the copyright status or correctness of licensing terms »

> « you should verify the copyright status of each image »

- Le stockage est prévu : « Download or hotlink the file, and use it ». Le lien direct n'est pas recommandé.
- Les licences SA y sont très courantes : sur huit photos « de qualité » d'animaux testées, sept étaient en BY-SA et une dans le domaine public. Le filtre rejettera beaucoup d'images.
- L'API donne licence, auteur et restrictions. Elle m'a répondu « trop occupée » plusieurs fois. Limites de débit actuelles : non vérifiées.

**Smithsonian** ([conditions](https://www.si.edu/termsofuse), [FAQ](https://dashboard.si.edu/openaccess/faq)) : texte lu dans des extraits de recherche, car le site refuse mon outil.
> « you can use, transform, and share our open access assets without asking permission from the Smithsonian »

La FAQ précise que CC0 ne couvre que le droit d'auteur. Clé gratuite par [api.data.gov](https://api.data.gov/signup) ; limite propre au Smithsonian non vérifiée.

**Art Institute of Chicago** ([conditions](https://www.artic.edu/terms), [images](https://www.artic.edu/open-access/open-access-images), [API](https://api.artic.edu/docs/))
> « for any purpose, including commercial and noncommercial uses, without additional permission »

Tailles servies par l'API : 843 px conseillés, 1 686 px au plus. Insuffisant pour un fort zoom.

**NASA** ([règles d'usage](https://www.nasa.gov/nasa-brand-center/images-and-media/))
> « generally are not subject to copyright in the United States. You may use this material for educational or informational purposes »

> « NASA should be acknowledged as the source of the material. »

- Un jeu n'est pas clairement un usage éducatif ou informatif, et le statut hors des États-Unis n'est pas garanti. La page ne dit rien de précis sur la modification.
- Logos, personnes identifiables et images de tiers sont exclus ou soumis à accord.
- C'est donc **plus flou que ta règle**. Exclue au lancement. Beaucoup de photos d'espace en CC BY ou CC0 existent sur Commons.

**Openverse** ([conditions](https://docs.openverse.org/terms_of_service.html))
> « does not verify its licensing status »

> « You must not scrape the content in the Openverse catalog »

Utile pour chercher à la main, jamais comme preuve de licence. Limites de débit : non vérifiées.

**Unsplash** ([règles de l'API](https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines), [copie de la licence](https://scancode-licensedb.aboutcode.org/unsplash.html))
> « All API uses must use the hotlinked image URLs returned by the API »

> « This license does not include the right to compile photos from Unsplash to replicate a similar or competing service. »

La licence autorise pourtant le téléchargement et la modification, mais ce n'est ni CC0 ni CC BY. Page officielle de la licence non lue (accès refusé).

**Pexels** ([conditions](https://pexels.com/terms-of-service)) et **Pixabay** ([licence](https://pixabay.com/en/service/license/), [conditions](https://pixabay.com/service/terms/), [API](https://pixabay.com/api/docs/)) : textes lus dans des extraits de recherche, sauf l'API de Pixabay.
> Pexels : « You cannot sell or distribute the Content (either in digital or physical form) on a Standalone basis. »

> Pixabay : « solely using a filter, changing colors, resizing or cropping the Content remains Standalone use »

Notre jeu affiche justement une image simplement recadrée : c'est le cas visé. L'API de Pixabay interdit aussi les téléchargements massifs.

### 7.3 Règle de licence proposée

**Acceptées** : `CC0-1.0`, `PDM-1.0` ou domaine public prouvé, `CC-BY-2.0`, `3.0` et `4.0`.

**Refusées d'office** : NC, ND, SA, GFDL seule, « usage équitable », licence absente ou personnalisée.

La [licence CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.en) permet de copier, partager et adapter, à condition de garder l'auteur, la mention de licence, le lien vers la source et d'indiquer les modifications. Un lien vers une page qui contient ces informations est admis.

- **À la révélation** : « Titre, Auteur, CC BY 4.0, via Wikimedia Commons, image redimensionnée ».
- **Page de crédits** : générée par le build, une ligne par image avec les liens, ouverte depuis « À propos et crédits ».

**Contrôles qu'aucun script ne peut faire :**
- personnes reconnaissables, marques, affiches, pochettes, personnages ;
- **œuvre photographiée** : une photo CC0 d'une sculpture récente reste un problème. Artiste ou architecte mort il y a plus de 70 ans, sinon refus ;
- **bâtiments récents en France** : l'exception de panorama est [limitée aux personnes physiques et hors usage commercial](https://cms.law/fr/fra/a-la-une/la-nouvelle-exception-de-panorama-et-la-reproduction-de-l-image-de-l-immeuble). Refuser aussi les éclairages nocturnes de monuments ;
- **domaine public aux États-Unis seulement** : refuser, sauf si l'auteur est aussi mort depuis plus de 70 ans. Les prolongations françaises particulières sont non vérifiées.

**Portraits peints anciens : acceptés** (décision de Loann). La règle sur les personnes reconnaissables vise les personnes réelles d'aujourd'hui.

## 8. Import des images

**Codé à l'étape 4** (`content/scripts/images/`, mode d'emploi : `docs/schema-contenu.md`). Scripts Node sur le PC, sans dépendance nouvelle : FFmpeg est déjà installé. Sources branchées, sans clé ni compte : Wikimedia Commons, Met, Rijksmuseum. Le Smithsonian demande une clé gratuite api.data.gov : pas branché.

| Commande | Effet |
|---|---|
| `images:add -- <adresse de la page source>` | Lit la licence par l'API de la source, refuse hors liste, télécharge l'original, enregistre auteur, licence, liens, date et empreinte |
| `images:review` | Ouvre une page locale pour cadrer et contrôler |
| `images:build` | **Recadre au format exact du cadre**, crée les deux fichiers WebP, retire les métadonnées, nomme par empreinte, produit la page de crédits |
| `images:check` | Vérifie en ligne que la source existe et que la licence n'a pas changé |

**Recadrage :**
- Format imposé : `ZOOM_FRAME_RATIO` (1,577), la même constante que la TV. Plus aucune bande.
- Le script propose le plus grand cadrage possible, centré. Tu peux le déplacer et le réduire dans la page de contrôle.
- Tu peux aussi exclure les bords du scan ou le cadre du tableau.
- Le script contrôle la taille après recadrage et calcule le départ de chaque image : × 6, réduit jusqu'à × 5 si besoin, refus en dessous de 3 580 px (règle et message : 3.3). Si le recadrage change, le calcul est refait.
- Le recadrage est noté dans le crédit (« image recadrée ») en CC BY seulement, qui oblige à signaler les modifications. Pas en domaine public ni en CC0 (décision de Loann).

**Le build s'arrête si** une licence est hors liste, un crédit incomplet, une image non approuvée, utilisée deux fois, mal proportionnée ou trop petite pour son départ, un fichier absent, une proposition au-delà de 40 caractères (avertissement au-delà de 32), ou le point de zoom hors de l'image. Changer l'image, le cadrage, le départ ou la question après l'approbation l'annule.

**Sortie** (`images:build`, rien n'est envoyé) :
- `C:\dev\images-publiees\` : dossier prêt à envoyer, avec `images/`, `credits.html` et `_headers` (cache d'un an sur les images, lecture permise depuis un autre site) ;
- `content/import-lancement/` : `quizzes.json` et `questions.json` complets, autres jeux compris, à importer sur `/quizzes` puis `/questions`. **Jamais à la racine ni sur `/config`** (9.3).

L'adresse des images est écrite à un seul endroit : `content/images-host.json` (projet Cloudflare Workers avec fichiers statiques `quizin-images`, créé par Loann en décembre 2026), sans le dossier `images`, que le build ajoute. La changer, puis refaire `images:build` et l'import. Un test échoue si elle apparaît ailleurs, documents compris.

**Ordre de mise en ligne : les images d'abord, le catalogue ensuite.** Une image remplacée reste dans le dossier, car le catalogue en ligne peut encore s'en servir. `-- --vider` repart de zéro, seulement avant la toute première mise en ligne.

Envoi et mises à jour : `docs/images-en-ligne.md`.

**TV et domaine workers.dev : compatible.** Aucune politique de sécurité ne limite les adresses d'images, ni dans `firebase.json` pour la TV, ni dans sa page. Un test échoue si une politique ajoutée plus tard oublie l'hébergeur. Les règles de la base acceptent toute adresse https finissant par une empreinte et `.webp`.

**Ton contrôle, image par image :** voir l'image entière, le départ et la simulation du recul ; ajuster le cadrage, le point de zoom et la force ; ouvrir la source ; puis cocher cinq cases :
1. licence relue sur la source ;
2. pas de personne reconnaissable (portraits peints anciens acceptés) ;
3. pas de marque ni d'œuvre protégée ;
4. réponse et propositions justes ;
5. départ ni trop facile ni impossible.

**Rangement :**
- originaux dans `C:\dev\images-originales\`, hors du dépôt, à sauvegarder ;
- fiches et preuves de licence dans `content/image-check/`, versionnées ;
- fichiers à publier dans `C:\dev\images-publiees\`, hors du dépôt.

## 9. Interrupteur et anciennes versions

### 9.1 Interrupteur `config/zoomEnabled`

- Même principe que `blindTestV2Enabled` : **ouvert seulement si la valeur est `true`**. Absent ou autre valeur : fermé. Illisible : dernier état connu, sinon ligne grisée.
- Pendant la lecture : ligne grisée, sans « Bientôt ». Fermé et confirmé : « Bientôt ».
- L'hôte le relit avant de créer, de changer de jeu et de lancer.
- Le fermer n'interrompt pas une partie déjà lancée.
- Il se change dans la console Firebase, sans nouvelle version. `config/` est déjà en lecture seule pour l'appli. Depuis l'étape 3, les règles refusent aussi de créer ou de lancer une partie si la valeur n'est pas `true`.

### 9.2 Versions déjà installées

J'ai relu, dans les versions 1.0.1, 1.1.0, 1.2.0, 1.3.0 et 1.3.1, la fonction qui lit les fiches : toutes ignorent un type de jeu inconnu.

| Cas | Ce qui se passe |
|---|---|
| Hôte avec une ancienne appli | Le jeu n'apparaît pas et ses fiches sont ignorées. Les quatre autres jeux marchent. |
| Joueur avec une ancienne appli ouverte par le QR code | Il peut jouer : il voit la question et les quatre boutons habituels. Avant de rejoindre, la carte indique « Quiz » au lieu de « Blur ». |
| Joueur sur le site | Toujours à jour. |
| TV | Toujours à jour : la page vient du site. |

- **Il faut une nouvelle version de l'appli pour ajouter le jeu.** Ensuite, l'interrupteur suffit pour l'ouvrir ou le fermer.
- Pour prévenir les anciens hôtes, `config/appVersion` peut afficher « mise à jour disponible » à partir de la 1.3.0.
- Ces comportements sont déduits du code. Un vrai téléphone en 1.3.1 vérifiera à l'étape 9 que les autres jeux ne changent pas ; qu'il puisse rejoindre une partie de Blur ne se vérifiera qu'à la mise en production, car il ne parle qu'à la vraie base.

### 9.3 Ordre de mise en production

Commandes et contrôles : partie 13.

**Les règles de la base partent AVANT la TV et le site des joueurs** : la TV et le site lisent le nouveau champ public `cancelledImages`, refusé par les anciennes règles. Puis TV, site des joueurs, images, contenu, fabrication de l'appli, interrupteur juste avant l'envoi aux stores, et enfin publication. Chaque action est lancée par Loann. Les mêmes règles portent la limite de 30 thèmes d'une partie de Blur (10 avant, et toujours 10 pour les autres jeux) : à déployer avant d'importer un 11e thème.

**Point de contrôle : le blind test reste ouvert.** En production, `config/blindTestV2Enabled` vaut déjà `true` et doit le rester. Vérifié dans le code le 16 décembre 2026, étape par étape :

| Étape | Ce qu'elle écrit | Touche à `config` ? |
|---|---|---|
| Règles (`firebase deploy --only database`) | Les règles, jamais les données | Non |
| TV, site des joueurs | Des fichiers sur Hosting | Non |
| Images | Des fichiers chez l'hébergeur des images | Non |
| Catalogue | `/quizzes`, puis `/questions`, chacun sur son nœud | Non |
| Appli | Rien : `config` est en lecture seule pour elle | Non |
| Interrupteur de Blur | L'enfant `zoomEnabled` seul, à la main dans la console | Oui, cet enfant seulement |

- **Jamais d'import JSON sur `/config` ni à la racine** : il effacerait les autres interrupteurs, dont celui du blind test.
- `seed.mjs` et `blur.mjs` l'ouvrent dans `quiz-in-test` et refusent tout autre projet. Un test échoue si un autre script se met à le nommer.
- Avant la première étape, puis après la dernière : lire `blindTestV2Enabled` dans la console. Il doit valoir `true` les deux fois.

### 9.4 Ajouter un thème

1. Une ligne dans `content/image-themes.json` : nom (40 caractères au plus, 14 pour rester lisible), icône et couleur. Les choix possibles sont dans `shared/imageThemes.ts` ; palette visible avec la démo `/debug/catalog?icons=blur`.
2. Les images (`images:add`, contrôle de Loann avec `images:review`, `images:build`), puis leur mise en ligne, puis l'import du catalogue.

`images:build` copie l'icône et la couleur dans la fiche (`themeIcon`, `themeColor`) et refuse une valeur inconnue (`imageThemeErrors`). Une icône ou une couleur nouvelle demande, elle, une mise à jour de l'application.

## 10. Plan d'implémentation

### 10.1 Périmètre du lancement

**Inclus** : choix multiple ; solo et équipes ; huit thèmes ; 10, 15 ou 20 images ; 80 images ; interrupteur ; crédits.

**Reporté** : saisie libre (30 s), badges propres au jeu, images en hauteur, recherche et tris dans le catalogue.

Reporter la saisie libre est le bon choix : « Qu'est-ce que c'est ? » accepte beaucoup de réponses justes (« temple », « temple égyptien », « Dendour »). Mieux vaut voir d'abord ce que les joueurs répondent.

### 10.2 Étapes

Le code se fera sur une nouvelle branche locale, dans un dossier séparé. Une étape ne commence qu'après ta validation de la précédente. À chaque étape : typage, style et tous les tests existants.

| # | Étape | Fichiers principaux | Ce que je teste | Ce que tu fais |
|---|---|---|---|---|
| 0 | **Banc d'essai, 2e passe (terminée)** : mesure en trois phases, × 5 et × 6, départ immobile, fichiers de 1 600 px recadrés. Variantes 2 et 3 retirées de la télécommande | `receiver/src/lib/zoom/*`, `useZoomBench.ts`, `ZoomBenchOverlay.tsx`, `recul.html`, `reculSender.ts`, `zoom-essai/` (retirés du projet, gardés dans l'étiquette locale `banc-essai-blur`, 13.1) | Calculs, cadrage sans bande, page dans Chromium 92 | Fait : × 6, départ direct (3.6) |
| 1 | **Règles écrites (terminé)** | `docs/spec.md` (section 23) | Cohérence avec ce plan | Valider la spec et fournir la maquette de l'accueil |
| 2 | **Moteur et points (terminé)**, équipes et annulation comprises | `shared/zoom.ts`, `types.ts`, `hostEngine.ts`, `quizValidation.ts`, `quizCatalog.ts`, `questionPool.ts`, `publicFields.ts` | Points, pause, image suivante, tirage, départ à × 6 et direct par défaut, partie complète simulée | Rien |
| 3 | **Règles de la base (terminé, pas déployé)** | `database.rules.json`, `tests/rules/` | Sur l'émulateur : un joueur ne lit jamais l'image, la TV oui, les autres jeux ne changent pas | Relire. Pas de déploiement encore |
| 4 | **Import des images (terminé, 10 images d'essai à contrôler par Loann)** | `content/scripts/images/`, `docs/schema-contenu.md` | Refus des mauvaises licences, recadrage exact, **taille minimale (refus sous × 5, départ réduit entre × 5 et × 6)**, limite de 40 caractères | Contrôler 10 images et me dire si la page est pratique |
| 5 | **TV (codée, à regarder sur la box)** | Nouveaux `ZoomScreen`, `ZoomImage`, `ZoomImagesProvider`, `imageLoader`, `useTvImages` ; partie d'essai `ZoomTrial` ; `strings.ts` | Captures de 2 à 20 joueurs, rechargement en pleine question, image absente, Chromium 92 | Regarder les captures, puis la box sur `essai-tv` |
| 6 | **Téléphones (terminé)** : choix des thèmes et du nombre, fiche, salon, joueur, « Annuler l'image », crédits, accueil en 5 lignes, résultat resserré sur petit écran | `HomeView.tsx`, `GameTile.tsx`, `homeLayout.ts`, tutoriel, `catalog/[gameType].tsx`, `pool.tsx`, `LobbyHeader.tsx`, `RevealView.tsx`, `about.tsx` | Barre du temps sans secondes ni points, petits écrans, police agrandie, tutoriel, quatre jeux existants | Essayer sur Android et iPhone |
| 7 et 8 | **Équipes, interrupteur et statistiques (terminées, faites ensemble)** | `zoomEdgeCases.test.ts`, `quizCatalog.ts`, `openGames.ts`, `stats.ts`, `database.rules.json` (pas déployé), `admin/` | Équipe de 10, joueur qui part, retardataire, 4 équipes, image annulée, Suspense ; jeu ouvert, fermé, illisible, hors ligne, fermé en pleine partie ; compteurs anonymes, image annulée jamais comptée | Rien |
| 9 | **Essai en famille**, avec le projet Firebase de test | Corrections seulement | Parties complètes avec de faux joueurs | Une soirée, dont un téléphone resté en 1.3.1 (détail en 10.5). Observer les équipes qui se répartissent les lettres (4.4). Appli de développement essayée par Loann : fiche allégée (pastilles des thèmes, textes courts) et salon sans texte permanent sur la TV (message de 4 s au toucher du bouton grisé) |
| 10 | **Contenu** : 80 images, et liaison des images fabriquées au contenu du jeu | `content/image-check/`, `buildImport.ts` | Contrôles du build, doublons, licences relues en ligne | Approuver chaque image |
| 11 | **Mise en production** : **les règles de la base partent AVANT la TV et le site des joueurs** (9.3). **Contrôle : `config/blindTestV2Enabled` vaut `true` avant et après** | Version de l'appli, notes de version | Liste de contrôle complète | Compte Cloudflare, déploiements, imports, builds, stores, interrupteur |

L'étape 10 peut avancer en parallèle dès que l'étape 4 est validée. **Saisie libre : étape 12, après le lancement.**

**Étape 11 : le déroulé complet est dans la partie 13.** Le nettoyage de l'historique avant le premier push est en 13.4.

### 10.3 Effort

Estimations, pas des engagements.

| Étape | Mon temps | Ton temps |
|---|---|---|
| 0 | 20 à 40 min | 30 min |
| 1 | 10 min | 30 min et la maquette |
| 2 et 3 | 45 min à 1 h 15 | 15 min |
| 4 | 30 à 60 min | 45 min |
| 5 | 45 min à 1 h 15 | 45 min |
| 6 | 1 h à 1 h 30 | 1 h |
| 7 et 8 | 40 à 60 min | 20 min |
| 9 | 30 min à 1 h de corrections | Une soirée |
| 10 | 1 h 30 à 3 h | **5 à 7 h** (4 à 5 min par image) |
| 11 | 20 min | Environ 8 h, hors délais des stores (partie 13) |
| **Total** | **Environ 6 à 11 h** | **Environ 20 à 23 h, soirée comprise** |

Le contrôle des images est ton plus gros poste.

### 10.4 Essai de la TV sur la box

Les 10 images d'essai n'ont pas d'hébergeur : elles sont copiées dans le site du canal `essai-tv`, à côté de la page.
- `npm run images:essai` (dans `content/`) les fabrique dans `receiver/blur-essai/`, ignoré par Git, sans rien approuver.
- Elles ne partent dans un build que si `VITE_BLUR_ESSAI=1`. Un build normal ne contient ni ces images ni la partie d'essai.
- La partie d'essai (`?blurtest=1` ; la télécommande `recul.html` est dans l'étiquette `banc-essai-blur`, 13.1) montre les vrais écrans, avec le vrai moteur et de faux joueurs. Elle n'écrit rien dans la base.
- Une vraie partie avec des téléphones se fait à l'étape 9 (10.5) : les règles de Blur ne sont déployées nulle part.

### 10.5 Essai en famille (étape 9)

**Principe.** Tout se passe dans un projet Firebase de test, gratuit, séparé de la production (méthode : `docs/test-hors-production.md`). L'appli, la TV et le site des joueurs sont servis par le PC ; seules les images d'essai vont sur l'hébergement du projet de test. Rien en production, aucun build EAS : l'appli de l'hôte est fabriquée sur le PC.

| Écran | Comment |
|---|---|
| Téléphone de l'hôte (Android) | « Quiz'in Dev » (`com.herocorp.quizin.dev`), fabriquée sur le PC (guide, partie C bis), installée à côté de l'appli du store et reliée au PC par le même Wi-Fi |
| Joueurs (Android et iPhone) | Navigateur, par le QR code de la TV, qui mène au PC pendant l'essai. Jamais le QR code ni le lien « Inviter » de l'appli : ils mènent à la production |
| TV | Chrome sur le PC, en HDMI ou avec l'onglet casté. **Jamais le bouton Cast de l'appli** : il ouvre la TV de production |
| Téléphone en 1.3.1 | Appli du store, sur la production : vérifier seulement que rien n'a changé, Blur absent et les autres jeux intacts. Il ne peut pas rejoindre la partie d'essai |

**Préparé** : guide pas à pas `docs/essai-famille-blur.md` et fiche d'une page `docs/essai-famille-blur-fiche.html`. Le script `scripts/test-project/blur.mjs` refuse la production : il envoie les 10 images sur l'hébergement gratuit du projet de test (les règles exigent une adresse sécurisée, que le PC n'a pas), remplit la base, ouvre Blur dans ce projet seulement et règle l'appli et la TV du PC.

**Sans serveur sur le PC (préparé le 16 décembre 2026, rien d'envoyé ni de fabriqué)** : la TV et ses images sur `quiz-in-test.web.app`, le site des joueurs sur `quiz-in-test-joueurs.web.app`, et un APK autonome de « Quiz'in Dev ». `blur.mjs` construit, contrôle et envoie les deux sites ; `apk.mjs` fabrique et contrôle l'APK. Les deux n'acceptent que `quiz-in-test`. L'essai servi par le PC reste possible en secours.

**Déroulé de la soirée (environ 1 h 15).**
1. Solo, 10 images, pas à pas.
2. Deux équipes, 10 images. Observer si les joueurs se répartissent les lettres (4.4).
3. Incidents provoqués : annuler une image, quitter et revenir, mettre en pause, recharger la TV.
4. Une partie de Quiz et une de Gribouille, pour vérifier que rien n'a changé.

**À noter** : images trop faciles ou trop dures, ennui avant la fin du recul, lisibilité des propositions à 3 m, téléphones lents, réactions aux points des équipes.

**Limites de l'essai.** Seulement 10 images, sauf si Loann en fait contrôler d'autres avant : avec 10 images, la deuxième partie remontre les mêmes et il n'y a pas d'image de réserve. Les performances sur la box ne sont pas mesurées par cette méthode : elles se vérifient avec la partie d'essai du canal `essai-tv` (10.4).

## 11. Risques, questions et actions

### 11.1 Risques

| Risque | Niveau | Parade |
|---|---|---|
| **100 connexions simultanées** (Firebase Spark) | Élevé si succès | Environ 14 parties en même temps avec 7 appareils chacune, **tous jeux confondus**. Au-delà, les nouveaux appareils ne se connectent plus. Surveiller la console un samedi soir. La parade durable est l'offre Blaze, payante à l'usage : ta décision, pas avant d'en voir le besoin. |
| **Clause de Cloudflare sur les images** | Moyen | Leurs conditions permettent de limiter un compte qui sert surtout des images. L'application à l'offre gratuite est ambiguë (6.3). Demander une confirmation écrite avant la production. L'adresse se change sans mettre à jour l'appli, et les originaux restent chez toi. |
| Nom « Blur » déjà utilisé par d'autres jeux | Moyen | Nom gardé par Loann, avec les précautions du 11.4. Écrit à un seul endroit : il peut changer avant la sortie si un conflit apparaît. |
| Équipe qui se répartit deux ou trois lettres sans savoir | Accepté | Gain moyen limité à 375 points (4.4), à observer pendant l'essai en famille |
| Triche par le catalogue ou par une fausse TV | Accepté | Limites connues acceptées, à rouvrir seulement si de la triche apparaît ; la vraie correction demande Blaze, exclu tant qu'une solution stable n'existe pas (4.2) |
| Licence fausse à la source | Moyen | Preuve gardée, contrôle humain, retrait rapide |
| Trop peu d'originaux assez grands | Moyen | Minimum 3 580 × 2 270 px après recadrage. Tri automatique par taille, priorité au Rijksmuseum et aux « Quality images » de Commons (3.3) |
| Autres TV plus lentes que la box | Moyen | Essai sur une seconde TV |

### 11.2 Questions ouvertes pour Loann

Aucune. Résultat du joueur en équipes : « TA RÉPONSE +775 », puis « Pour l'équipe : +581 (1 mauvaise lettre) », appliqué avant l'essai en famille pour qu'il le valide.

### 11.3 Ce que Loann doit faire

**Maintenant**
- [x] Faire les essais de l'étape 0 sur la box, choisir le grossissement et le départ.
- [x] Valider la section 23 de `docs/spec.md`, puis l'étape 2.
- [x] Valider l'étape 3 et ses deux limites (4.2).
- [ ] Contrôler les 10 images d'essai (`npm run images:review` dans `content/`). Navire de guerre : départ placé sur les voiles par Loann.
- [x] Regarder les captures de l'étape 5, puis la partie d'essai sur la box (canal `essai-tv`, 10.4).
- [x] Valider ou corriger le détail de l'étape 6.
- [x] Valider le détail de l'étape 9 (10.5).
- [ ] Créer le projet Firebase de test, gratuit et sans carte, puis suivre `docs/essai-famille-blur.md`.
- [x] Contrôler les trois titres courts marqués « à vérifier » : grand-duc, paon, « Maquette du William Rex ».
- [ ] Relire les auteurs des trois œuvres d'art (Champ de blé, Grande Vague, Ronde de nuit) et les approuver de nouveau, puis contrôler le hibou.

**Quand tu veux, sans bloquer le développement**
- [ ] Contrôler le nom « Blur » à l'INPI et à l'EUIPO (11.4).

**Pendant le développement**
- [x] Valider la maquette de l'accueil en 5 lignes.
- [ ] Commiter ou mettre de côté les changements en cours dans `C:\dev\quiz-in` avant toute fusion : certains touchent les mêmes fichiers (`strings.ts`, `docs/spec.md`).
- [ ] Contrôler les images et sauvegarder les originaux.

**Avant la production**
- [x] Créer un compte Cloudflare gratuit et le projet `quizin-images`.
- [ ] Activer la double authentification sur ce compte.
- [ ] Demander à Cloudflare une réponse écrite sur l'usage des images avec l'offre gratuite.
- [ ] Regarder les connexions simultanées dans la console Firebase un samedi soir.
- [ ] Décider si les images gardent l'adresse `workers.dev` ou passent sur un sous-domaine à toi (6.3).
- [ ] Vérifier dans la console que `config/blindTestV2Enabled` vaut `true`, avant la première étape et après la dernière (9.3).
- [ ] Lancer les déploiements (**les règles de la base partent AVANT la TV et le site des joueurs**), imports, builds et envois aux stores.

### 11.4 Vérification du nom « Blur »

**Décision de Loann : « Blur » est gardé.** C'est uniquement le nom du mode de jeu dans Quiz'in. L'application s'appelle toujours Quiz'in.

**Précautions**
- Dans les vidéos, les descriptions et les fiches des stores, toujours écrire **« Blur, dans Quiz'in »**.
- Ne jamais utiliser « Blur » seul comme mot-clé ou comme hashtag.
- Le nom reste écrit à un seul endroit (`shared/zoom.ts`), pour pouvoir changer avant la sortie si un conflit apparaît. Les textes des stores et des vidéos seraient alors à reprendre.

Ces précautions réduisent le risque de confusion, sans garantir l'absence de conflit. Recherche du 15 décembre 2026 : elle ne dit **pas** que le nom est disponible.

**Trouvé, fiches des stores lues directement**

| Nom | Où | Ce que c'est | Proximité |
|---|---|---|---|
| **[Blur – Jeu de soirée en groupe](https://play.google.com/store/apps/details?id=com.borst&hl=fr)** (Holmseth Lieth Productions) | Google Play, plus de 50 000 téléchargements, et [App Store](https://apps.apple.com/fr/app/id1268263134) (vendeur : Alfred Lieth Aroe), sorti en 2017, mis à jour en mai 2026 | Jeu de soirée entre amis, en français, questions et défis | **Très forte** : même nom, même public |
| [Trivia Blur : Devine l'image](https://play.google.com/store/apps/details?id=com.trivialvisual&hl=fr) (WeyNet) | Google Play, plus de 50 téléchargements | Photo floue qui se précise, 6 choix, plus de pièces si on est rapide | **Forte** : presque le même principe |
| [Blur Film](https://apps.apple.com/fr/app/id1541127523) (Musa Umut Sever) | App Store | Quiz de films | Moyenne |
| [Devine l'image floue](https://apps.apple.com/fr/app/id6754966633) (Rifat Monzur) | App Store | Image floue qui devient nette | Principe proche, autre nom en français |

**Trouvé, mais seulement par un moteur de recherche**
- « Blur: Guess the Image », App Store : la fiche ne répond plus. Existence actuelle **non vérifiée**.
- « unblur.app - Picture Quiz », App Store et Google Play : fiche non relue.
- [Blur](https://en.wikipedia.org/wiki/Blur_(video_game)), jeu de course d'Activision (2010). Sa marque américaine pour les logiciels de jeu serait annulée depuis 2021, et Blur Studio aurait une marque américaine BLUR active pour l'animation : **non vérifié**, pages refusées à mon outil.

**Non vérifié**
- Marques « Blur » à l'INPI : la base refuse mon outil.
- Marques « Blur » à l'EUIPO et dans TMview : recherche impossible sans navigateur.
- Existence d'un jeu de société « Blur ».
- Accord d'un store pour ce nom, et droits éventuels des éditeurs ci-dessus.

**À contrôler par Loann (non bloquant)**
1. [INPI](https://data.inpi.fr/), marques : « blur », classes 9, 28 et 41, marques en vigueur.
2. [TMview](https://www.tmdn.org/tmview/) : « blur », France, Union européenne et marques internationales, mêmes classes.
3. Titulaires à chercher aussi : Holmseth Lieth Productions, Alfred Lieth Aroe, Activision, Blur Studio.
4. Si une marque proche apparaît, demander l'avis d'un professionnel avant la sortie.

**Autre remarque** : « blur » veut dire « flou ». Or notre image est nette et s'éloigne. Le nom peut faire attendre une image floue, comme dans les jeux ci-dessus.

### 11.5 Nettoyage séparé, après Blur : les « · » des autres jeux

Demandé par Loann : rien n'est changé ici, c'est seulement la liste. Blur n'en affiche aucun.

| Où | Textes concernés |
|---|---|
| Catalogue Quiz | « N questions · N quiz · N déjà joués », « Filtres · N », « N quiz · triés par … », « … · et N de plus », tuiles des thèmes |
| Partie par thèmes | « N questions · environ N min · 2 à 20 joueurs », « Continuer · N questions », « Valider · N questions », récapitulatif et niveaux |
| Bluff | « Thème · N questions », « N quiz · N questions », « Mon mélange · N quiz », « Bluff · Invente une fausse réponse », « Bluff · Quelle est la vraie réponse ? », « A · tu as écrit … » |
| Blind test | « Blind test · titre », « · artiste », « · titre et artiste » |
| Gribouille | « N manches · environ N min », « Deux doigts pour zoomer … · un doigt pour dessiner », « Tu dessines · 1:12 » |
| Fiche et salon | « N questions · environ N min · jusqu'à 20 joueurs », nom du quiz et niveau, résumé du son (lu par le lecteur d'écran) |
| Équipes et Contrôle | « · ton équipe », nombre de réponses du Contrôle |
| TV | Nom du quiz et niveau, meilleur joueur d'une équipe, résumé de Gribouille |
| Sans joueur devant | Panneaux de mesures de la TV, démos, page privée des statistiques |

## 12. Non vérifié

**Bloquant pour la suite du code** : plus rien. La fluidité et la netteté sont mesurées (3.6).

**Bloquant pour la production**
- Clause de Cloudflare et offre gratuite.

**Non bloquant**
- Nom « Blur » : marques INPI et EUIPO (11.4), à contrôler par Loann.
- Comportement sur d'autres TV que la box.
- Propositions de 40 caractères sur la box elle-même.
- Limites de débit actuelles de Wikimedia et du Smithsonian. Les ajouts se feront par petits lots.
- Textes officiels complets d'Unsplash, Pexels et Pixabay : sources écartées de toute façon.
- Texte officiel complet du Smithsonian : à relire avant d'utiliser cette source.
- Poids moyen sur un vrai lot : seize images mesurées (6.1).
- Répartition des parties dans le mois (6.4) : hypothèses.

## 13. Mise en production, pas à pas (étape 11)

Écrit le 17 décembre 2026. **Fusion dans `main` faite le 17 décembre (13.4, étapes 2a à 2d). Le reste n'a pas été exécuté.** La fusion (13.4) a été essayée dans une copie jetable du projet, supprimée depuis. Les contrôles des fichiers fabriqués ont été essayés sur des fichiers existants.

**Comment lire cette partie**
- Toutes les commandes sont pour PowerShell. Copie-les une par une.
- **Claude** : fait sur ta demande. **Loann** : toi seul. Aucun push, build, déploiement, import ou envoi ne part sans toi.
- Après chaque étape, il y a un contrôle. **S'il échoue, arrête-toi** et applique « Revenir en arrière ».
- Choisis un matin de semaine pour 13.6 à 13.9 : peu de gens jouent, et tu as la journée pour corriger.

### 13.1 Décisions prises par Loann le 17 décembre 2026

| # | Décision | Conséquence |
|---|---|---|
| 1 | **Le travail en cours dans `C:\dev\quiz-in` part avec la fusion** : carte « Installe l'appli », 16 blind tests, 8 Bluff, 15 quiz, mots de Gribouille | 13.4, étape 2a |
| 2 | **Le banc d'essai est retiré avant la fusion.** Fait le 17 décembre, dans un commit à part. Il reste complet dans l'étiquette Git **locale** `banc-essai-blur`, jamais poussée | Les 5,4 Mo d'images de mesure ne sont plus dans le projet. Elles n'entrent donc ni dans le commit de fusion, ni dans le site de la TV. Contrôlé de nouveau en 2d et 13.7 |
| 3 | **Blur s'ouvre juste avant l'envoi aux stores**, après les règles, la TV, le site des joueurs, les images et le catalogue | 13.12. Avant la publication, seuls les testeurs et les examinateurs le voient. La fermeture en urgence (13.14) reste possible pendant l'examen |

**Refaire des mesures plus tard**, dans un dossier à part, sans toucher au reste :

```powershell
cd C:\dev\quiz-in
git worktree add C:\dev\quiz-in-banc banc-essai-blur
npm --prefix C:\dev\quiz-in-banc\receiver install
```

Ce dossier sert sur le PC et sur le canal `essai-tv` seulement, jamais en production. Pour l'enlever : `git worktree remove C:\dev\quiz-in-banc`. L'étiquette reste. La télécommande `recul.html` n'existe plus que là ; `cast-sender.html` garde tous ses autres boutons.

### 13.2 Ce qui reste à vérifier

**Bloquant**

| Vérification | Pourquoi | Quand |
|---|---|---|
| Soirée en famille, **équipes comprises** (10.5) | Seul essai avec de vrais joueurs | Avant 13.4 |
| 80 images approuvées | `images:build` refuse sinon | Fait le 17 décembre |
| Jeux actuels sur la vraie box, avec la nouvelle TV | La TV change pour tout le monde, même en 1.3.1 | Dans 13.7 |
| Politique de confidentialité relue | La TV télécharge les images chez Cloudflare, qui voit donc son adresse internet. Le texte actuel ne cite pas Cloudflare. Paragraphe proposé en 10d (13.13), à relire par toi | Avant 13.12 de préférence, au plus tard avant l'envoi en examen |
| Vidéo de démonstration, filmée par toi (10c) | Apple ne peut pas toujours tester avec une TV | Avant l'envoi en examen |
| Formulaire « Sécurité des données » de Google Play relu (10e) | Il doit dire la même chose que la politique | Avant l'envoi en examen |
| Blur casté sur la vraie box, avec la TV de production | Jamais essayé : la base d'essai ne marche pas avec le Cast de production | Dans 13.12 |

**Non bloquant**

| Vérification | Si tu ne le fais pas |
|---|---|
| Marque « Blur » à l'INPI et sur TMview (11.4) | Risque de devoir changer le nom après la sortie. Plus simple à régler avant les captures et les vidéos |
| Réponse de Deezer et d'Apple sur les extraits | Aucun lien avec Blur. Le blind test reste ouvert comme aujourd'hui |
| Réponse de Cloudflare sur l'offre gratuite (6.3) | Risque faible au début. L'hébergeur se change sans nouvelle appli |
| Double authentification du compte Cloudflare | Dix minutes, à faire de toute façon |
| Essai sur une autre TV que la box | Tu l'apprendras par les joueurs |
| Un téléphone en 1.3.1 rejoint une partie de Blur (9.2) | À faire dans 13.12 si tu en as un |

### 13.3 Étape 1 : sauvegarder et noter l'état de départ

**Fait par :** Loann. **Temps :** 20 min. Ces commandes lisent la production, sans rien y écrire.

```powershell
New-Item -ItemType Directory -Force C:\dev\sauvegardes
robocopy C:\dev\quiz-in C:\dev\sauvegardes\quiz-in /E /XD node_modules android dist .expo
cd C:\dev\quiz-in
git bundle create C:\dev\sauvegardes\quiz-in.bundle --all
firebase database:get /quizzes --project quiz-in-7dbd6 -o C:\dev\sauvegardes\quizzes-avant.json
firebase database:get /questions --project quiz-in-7dbd6 -o C:\dev\sauvegardes\questions-avant.json
firebase database:get /config --project quiz-in-7dbd6 -o C:\dev\sauvegardes\config-avant.json
firebase database:get /config/blindTestV2Enabled --project quiz-in-7dbd6
```

Puis, à la main :
1. Console Firebase, projet **quiz-in-7dbd6**, Realtime Database, onglet Règles : copie tout le texte dans `C:\dev\sauvegardes\regles-avant.json`.
2. Console Firebase, Hosting : note l'heure de la dernière version des sites `quiz-in-7dbd6` (TV) et `quizin-play` (joueurs).

**Contrôle :**
- la dernière commande affiche `true` ;
- `config-avant.json` ne contient pas `zoomEnabled`, ou le contient à `false` ;
- les fichiers de `C:\dev\sauvegardes` ne sont pas vides.

`config-avant.json` sert à relire les valeurs. **Ne l'importe jamais.** Le dossier de sauvegarde contient tes fichiers `.env` : il ne quitte pas ton PC.

**Revenir en arrière :** rien à annuler.

### 13.4 Étape 2 : fusionner et nettoyer l'historique

**Le principe.** Les commits de `prototype-recul` ne partent jamais sur GitHub. Leur résultat entre dans `main` en **un seul commit neuf**. L'ancienne adresse `workers.dev` du commit `92bff4d` (elle contient un nom) reste donc sur ton PC, sans réécrire d'historique.

**Ce que l'essai de fusion a montré**

| Point | Résultat |
|---|---|
| Branches | `main` a 40 commits de retard sur `source-extraits-stored`, jamais envoyés. `prototype-recul` part de `source-extraits-stored` |
| Ton travail non commité | 108 fichiers, sans compter `.agents` et la copie du plan |
| Fichiers modifiés des deux côtés | `CLAUDE.md`, `docs/spec.md`, `docs/plan-dezoom.md`, `app/src/constants/strings.ts`, `receiver/src/strings.ts`, `receiver/scripts/tvCaptures.mjs` |
| Vrais conflits | **Un seul : `CLAUDE.md`**. Garder le paragraphe de ton côté **et** ceux de Blur |
| `docs/plan-dezoom.md` | Ta copie n'est pas suivie par Git et bloquerait la fusion : on la déplace |
| Après la fusion | Contenu construit, typage de la TV correct, 1 369 tests réussis et 1 ignoré (environ 10 de moins depuis le retrait du banc d'essai) |
| Données personnelles et secrets | L'ancienne adresse dans `92bff4d`, retirée ensuite. Aucun autre secret, chemin personnel ou adresse e-mail trouvé dans les changements |
| Auteur des commits | Ton adresse e-mail est dans chaque commit, y compris ceux déjà publics. Pour la suite, GitHub propose une adresse masquée (Settings, Emails). Non bloquant |

**2a. Enregistrer ton travail.** Fait par : Loann, ou Claude sur ta demande. **Temps :** 15 min.

```powershell
cd C:\dev\quiz-in
git branch --show-current
Move-Item docs\plan-dezoom.md C:\dev\sauvegardes\plan-dezoom-copie.md
git add -A -- . ':!.agents'
git status
git commit -m "Nouveaux blind tests, Bluff et quiz, carte d'installation, mots de Gribouille"
```

- La deuxième ligne doit afficher `source-extraits-stored`.
- Relis la liste de `git status` avant de commiter. **Jamais de `git add -A` seul** : il enverrait `.agents` (tes textes de communication) dans le dépôt public.
- Côté prototype, tout est prêt : tes dernières validations d'images sont commitées et le banc d'essai est retiré.

**2b. Fusionner.** Fait par : Claude sur ta demande, sinon toi. **Temps :** 10 min.

```powershell
cd C:\dev\quiz-in
git switch main
git pull --ff-only
git merge --ff-only source-extraits-stored
git merge --squash prototype-recul
git diff --name-only --diff-filter=U
```

La dernière ligne ne doit citer que `CLAUDE.md`. Un autre fichier : arrête-toi, ton travail a changé depuis l'essai. Ouvre `CLAUDE.md`, garde les deux côtés, supprime les trois lignes `<<<<<<<`, `=======` et `>>>>>>>`. Puis :

```powershell
git add CLAUDE.md
git commit -m "Blur : 5e jeu, une image en gros plan qui s'éloigne (fermé par config/zoomEnabled)"
```

**2c. Contrôler le résultat.**

```powershell
npm --prefix app run typecheck
npm --prefix app run lint
npm --prefix receiver run typecheck
npm --prefix receiver run lint
npm --prefix tests/unit test
npm --prefix tests/rules test
git status --short
```

Réussi si : aucune erreur, tous les tests passent, et il ne reste que `.agents/` dans la dernière liste.

**2d. Contrôler l'historique avant le push.**

```powershell
git log origin/main..main --oneline
git grep -hoE '[a-z0-9.-]+\.workers\.dev' main | Sort-Object -Unique
git log origin/main..main --oneline -G 'workers\.dev'
git log origin/main..main -p | Select-String -Pattern '^\+.*(@gmail|C:.{1,2}Users|AIza[0-9A-Za-z_-]{20}|PRIVATE KEY|storePassword)'
git log origin/main..main --name-only --format='' | Select-String -Pattern '(^|/)\.env|\.jks$|\.p8$|\.p12$|\.agents|images-test' | Sort-Object -Unique
git log origin/main..main --name-only --format='' | Select-String -Pattern 'zoom-essai|recul\.html' | Sort-Object -Unique
git ls-remote --tags origin banc-essai-blur
```

| Commande | Réponse attendue |
|---|---|
| 1 | 42 commits : les 40 déjà faits, ton travail, puis Blur |
| 2 | Une seule adresse, celle de `content/images-host.json` |
| 3 | Seulement le commit de Blur |
| 4 | Seulement des lignes de ce plan qui décrivent la recherche, aucune vraie valeur |
| 5 | Rien |
| 6 | Rien : les images de mesure ne partent pas |
| 7 | Rien : l'étiquette du banc d'essai n'est pas sur GitHub |

**2e. Envoyer.** Fait par : **Loann seul**. C'est public et définitif.

```powershell
git push origin main
```

**Ne pousse jamais `prototype-recul` ni l'étiquette `banc-essai-blur`.** N'utilise donc jamais `git push --all`, `--tags`, `--follow-tags` ou `--mirror`. Le push ne lance rien tout seul : le seul automatisme du dépôt, le nettoyage des parties, se déclenche à l'heure, pas au push.

**Contrôle :** `git status` dit que la branche est à jour avec `origin/main`.

**Revenir en arrière**
- **Pendant 2b, avant le commit :** `git reset --hard` annule la fusion en cours. Ton travail est déjà commité sur `source-extraits-stored`.
- **Avant le push :** `git switch main`, puis `git reset --hard origin/main`. Rien n'est perdu : tout reste sur `source-extraits-stored` et `prototype-recul`.
- **Après le push :** `git revert <numéro du commit de Blur>`, puis push. L'ancien contenu reste visible dans l'historique public.

### 13.5 Étape 3 : refaire les images et le catalogue

**Fait par :** Loann, ou Claude sur ta demande. **Temps :** 15 min. Toujours dans `C:\dev\quiz-in`, après la fusion : le catalogue du prototype contient une **ancienne version des autres jeux**.

```powershell
cd C:\dev\quiz-in\content
npm run build
npm run images:check
npm run images:build
```

`images:check` relit les licences en ligne et prend quelques minutes.

**Contrôle :**

```powershell
$q = Get-Content import-lancement\quizzes.json -Raw -Encoding UTF8 | ConvertFrom-Json
$q.PSObject.Properties | ForEach-Object { if ($_.Value.gameType) { $_.Value.gameType } else { 'quiz' } } | Group-Object | Select-Object Name, Count
(Get-ChildItem C:\dev\images-publiees\images).Count
```

Attendu, d'après l'essai du 17 décembre : `quiz` 70, `blindTest` 69, `bluff` 33, `zoom` 8, et au moins 160 images. Un nombre plus petit veut dire qu'un quiz a été écarté : relis les messages de `npm run build`.

**Revenir en arrière :** rien à annuler, tout est resté sur ton PC.

### 13.6 Étape 4 : règles de la base

**Fait par :** Loann. **Temps :** 10 min. **En premier** : la TV et le site lisent un champ que les anciennes règles refusent.

D'abord, le **contrôle commun** aux étapes 4 à 8 :

```powershell
cd C:\dev\quiz-in
git branch --show-current
git status --short
Get-ChildItem app, receiver -Force -Filter '.env*' | Select-Object FullName
Get-ChildItem Env: | Where-Object Name -Match '^(EXPO_PUBLIC_|VITE_|APP_VARIANT|CAST_RECEIVER)'
Select-String -Path app\.env, receiver\.env -Pattern 'PROJECT_ID'
```

| Commande | Réponse attendue |
|---|---|
| Branche | `main` |
| État | Seulement `.agents/` |
| Fichiers `.env` | Quatre : `.env` et `.env.example` dans chaque dossier, aucun autre |
| Variables | Rien |
| Projet | `quiz-in-7dbd6`, deux fois |

Puis :

```powershell
firebase deploy --only database --project quiz-in-7dbd6
```

**Contrôle :** « Deploy complete », puis une partie de Quiz avec l'appli actuelle (1.3.1) : créer, rejoindre, répondre, finir.

**Revenir en arrière :** console Firebase, Règles, colle `regles-avant.json`, Publier. **Si la TV et le site sont déjà partis, reviens d'abord en arrière sur eux**, puis sur les règles.

### 13.7 Étape 5 : TV

**Fait par :** Loann. **Temps :** 30 min. Effet immédiat pour tous les joueurs, même en 1.3.1.

**Seulement depuis `C:\dev\quiz-in`, jamais depuis `C:\dev\quiz-in-recul`** : le dossier du prototype contient des réglages et des images d'essai.

```powershell
cd C:\dev\quiz-in
(Get-ChildItem receiver\public\music\*.ogg).Count
Test-Path receiver\public\zoom-essai
npm --prefix receiver run build
Get-ChildItem receiver\dist\assets\*.js | ForEach-Object { [regex]::Matches([IO.File]::ReadAllText($_.FullName), 'quiz-in-[a-z0-9]+-default-rtdb') } | ForEach-Object { $_.Value } | Sort-Object -Unique
Test-Path receiver\dist\blur-essai
Test-Path receiver\dist\zoom-essai
```

Attendu : `5` musiques, `False`, un build sans erreur, **une seule base : `quiz-in-7dbd6-default-rtdb`**, puis `False` deux fois. Alors seulement :

```powershell
firebase deploy --only hosting:tv --project quiz-in-7dbd6
```

**Contrôle :**
1. `https://quiz-in-7dbd6.web.app/?perf=1` : la version affichée porte le numéro du dernier commit, sans « + ».
2. Sur la box, avec l'appli du store : une partie de Quiz en équipes, un Bluff, un Gribouille et un blind test avec le son.

**Revenir en arrière :** console Firebase, Hosting, site `quiz-in-7dbd6`, historique des versions, menu ⋮ de la version précédente, « Roll back » ([documentation](https://firebase.google.com/docs/hosting/manage-hosting-resources)). Puis relance la TV. Ne change rien dans la console Google Cast.

### 13.8 Étape 6 : site des joueurs

**Fait par :** Loann. **Temps :** 15 min.

```powershell
cd C:\dev\quiz-in
npm --prefix app run export:web
Get-ChildItem app\dist -Recurse -Filter *.js | ForEach-Object { [regex]::Matches([IO.File]::ReadAllText($_.FullName), 'quiz-in-[a-z0-9]+-default-rtdb') } | ForEach-Object { $_.Value } | Sort-Object -Unique
```

Attendu : `quiz-in-7dbd6-default-rtdb` seule. Alors seulement :

```powershell
firebase deploy --only hosting:players --project quiz-in-7dbd6
npm --prefix app run check:links -- https://quizin-play.web.app
npm --prefix app run check:fonts -- https://quizin-play.web.app
```

**Contrôle :** les deux vérifications réussissent, et un iPhone et un Android rejoignent une partie par le QR code.

**Revenir en arrière :** comme la TV, sur le site `quizin-play`.

### 13.9 Étape 7 : images, puis catalogue

**Fait par :** Loann. **Temps :** 30 min. **Les images d'abord, le catalogue après.**

**7a. Images.** Suis `docs/images-en-ligne.md`, partie 2 : dans le tableau de bord Cloudflare, projet `quizin-images`, dépose **le dossier `C:\dev\images-publiees` entier**. Si l'écran ne convient pas, la partie 3 du même guide donne la commande. Puis :

```powershell
cd C:\dev\quiz-in\content
$u = [regex]::Matches((Get-Content import-lancement\questions.json -Raw), 'https://[^"]+\.webp') | ForEach-Object { $_.Value } | Sort-Object -Unique
$u.Count
$ko = $u | Where-Object { try { (Invoke-WebRequest $_ -Method Head -UseBasicParsing).StatusCode -ne 200 } catch { $true } }
"Images en erreur : $(@($ko).Count)"
curl.exe -I $u[0]
```

**Contrôle :** 160 adresses, 0 erreur, et dans la dernière réponse `max-age=31536000` et `access-control-allow-origin: *`. Ces lignes servent aussi à la surveillance (13.14).

**Revenir en arrière :** tableau de bord Cloudflare, version précédente. Sans effet pour les joueurs tant que Blur est fermé.

**7b. Catalogue.** Console Firebase, projet **quiz-in-7dbd6**, Realtime Database, Données :
1. Clique sur **`quizzes`**. Le chemin affiché doit finir par `/quizzes`. Menu ⋮, Importer JSON : `C:\dev\quiz-in\content\import-lancement\quizzes.json`.
2. Tout de suite après, clique sur **`questions`**, même vérification : `import-lancement\questions.json`.

**Jamais à la racine, jamais sur `/config`.** L'import remplace tout le nœud choisi. Prends bien `import-lancement`, pas `import`, qui n'a pas Blur.

**Contrôle :**

```powershell
firebase database:get /config/blindTestV2Enabled --project quiz-in-7dbd6
firebase database:get /quizzes --shallow --project quiz-in-7dbd6 -o C:\dev\sauvegardes\quizzes-apres.json
@((Get-Content C:\dev\sauvegardes\quizzes-apres.json -Raw | ConvertFrom-Json).PSObject.Properties).Count
```

Attendu : `true`, puis 180 fiches. Dans l'appli du store : les nouveaux quiz apparaissent, une partie se lance, et Blur n'apparaît pas.

**Revenir en arrière :** importe `quizzes-avant.json` sur `/quizzes` et `questions-avant.json` sur `/questions`.

### 13.10 Étape 8 : fabriquer la 1.4.0

**Version : 1.4.0**, car un jeu est ajouté. Derniers builds connus : versionCode 13 et buildNumber 14. Les prochains seront donc **14 pour Android et 15 pour iOS**. EAS les choisit seul : un build raté peut en consommer un, et un numéro plus grand n'est pas un problème.

**8a. Préparer.** Fait par : Claude sur ta demande. `"version": "1.4.0"` dans `app/app.json`, notes de version dans `docs/notes-de-version.md`, commit. Puis push par toi.

**8b. Vérifier.** Fait par : Loann. Refais d'abord le contrôle commun de 13.6, puis :

```powershell
cd C:\dev\quiz-in\app
npx eas-cli build:version:get --platform all --profile production
npx eas-cli env:list production
npx eas-cli config --platform android --profile production
```

Attendu :
- 13 et 14 ;
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID` vaut `quiz-in-7dbd6`, et aucune ligne `EXPO_PUBLIC_TEST_SITES`, `APP_VARIANT` ou `CAST_RECEIVER_APP_ID` ;
- nom `Quiz'in` (pas « Dev »), paquet `com.herocorp.quizin`, version `1.4.0`, Cast `AA4E97E3`.

**8c. Fabriquer.** Fait par : **Loann seul**.

```powershell
npx eas-cli build --profile production --platform android
npx eas-cli build --profile production --platform ios
```

Toujours `--profile production`. Les profils `preview`, `preview-essai-tv` et `development` ne vont pas sur les stores.

**8d. Contrôler les fichiers.** Télécharge le `.aab` et le `.ipa`. Pour chacun, change le nom dans la première ligne, puis lance le tout :

```powershell
$f = "$HOME\Downloads\NOM-DU-FICHIER.aab"
$d = "$env:TEMP\controle-quizin"
Remove-Item -Recurse -Force $d -ErrorAction SilentlyContinue
New-Item -ItemType Directory $d | Out-Null
tar -xf $f -C $d
$l = [Text.Encoding]::GetEncoding(28591)
$t = (Get-ChildItem $d -Recurse -File | Where-Object Name -Match '^(index\.android\.bundle|main\.jsbundle|AndroidManifest\.xml|Info\.plist)$' | ForEach-Object { [IO.File]::ReadAllText($_.FullName, $l) -replace "`0", '' }) -join ' '
[regex]::Matches($t, 'quiz-in-[a-z0-9]+-default-rtdb') | ForEach-Object { $_.Value } | Sort-Object -Unique
"Cast de production : $($t.Contains('AA4E97E3')), Cast d'essai : $($t.Contains('0D978EA2'))"
```

Attendu : `quiz-in-7dbd6-default-rtdb` **seule**, Cast de production `True`, Cast d'essai `False`. Essayé sur un ancien `.aab`, **pas sur un `.ipa`**. Si l'`.ipa` ne répond rien, vérifie-le en jouant une partie avec TestFlight.

**Revenir en arrière :** ne pas envoyer le fichier. Corrige et refais un build.

### 13.11 Pièges : ce qui pourrait viser le projet de test

| Piège | Effet | Comment l'éviter |
|---|---|---|
| `app/.env.development.local` ou `receiver/.env.test` | Relient l'appli et la TV du PC à `quiz-in-test` | Ils n'existent que dans `C:\dev\quiz-in-recul`. Ne copie jamais un `.env` d'un dossier à l'autre |
| Variable restée dans la fenêtre PowerShell (`VITE_…`, `EXPO_PUBLIC_…`, `APP_VARIANT`, `CAST_RECEIVER_APP_ID`) | Elle passe avant le fichier `.env` | Ouvre une fenêtre neuve et fais le contrôle commun (13.6) |
| `VITE_BLUR_ESSAI=1` | Met la partie d'essai et ses images dans la TV | `Test-Path receiver\dist\blur-essai` doit dire `False` |
| Déploiement depuis `C:\dev\quiz-in-recul` | Publie la TV du prototype | Vérifie le dossier et la branche `main` |
| Commande `firebase` sans `--project` | Vise la production, même si tu pensais au test | Écris toujours `--project` |
| Console Firebase ouverte sur `quiz-in-test` | Import ou interrupteur dans le mauvais projet | Lis le nom du projet en haut avant chaque clic |
| `content\import-lancement` du prototype | Remplace les autres jeux par une ancienne version | Importe seulement depuis `C:\dev\quiz-in` |
| `scripts/test-project/*.mjs` | Remplissent le projet de test | Inutiles ici. Ils refusent la production |
| « Quiz'in Dev » encore sur ton téléphone | Tu crois tester la production | Pour les essais, ouvre « Quiz'in », sans « Dev » |
| Profil EAS `preview-essai-tv` | Cast vers la TV d'essai | `--profile production` |
| Le texte `quiz-in-test` trouvé dans un fichier fabriqué | Fausse alerte : ce nom est écrit dans le code commun | Ce qui compte est l'adresse de la base, `…-default-rtdb` |
| `config/audioSource` | Change la source des extraits du blind test | N'y touche pas pendant cette mise en production |

### 13.12 Étape 9 : ouvrir Blur, puis l'envoyer aux testeurs

**À faire quand les étapes 4 à 8 sont réussies :** règles, TV, site des joueurs, images, catalogue, builds contrôlés. Fait par : Loann.

**Qui voit Blur avant la publication ?** Seulement les testeurs et les examinateurs d'Apple et de Google : eux seuls ont la 1.4.0. Les versions 1.0.1 à 1.3.1 ignorent ce jeu, même ouvert.

**9a. Ouvrir Blur.** Console Firebase, projet **quiz-in-7dbd6**, Données, nœud `config` : ajoute **l'enfant** `zoomEnabled`, type booléen, valeur `true`. Pas d'import.

```powershell
firebase database:get /config/zoomEnabled --project quiz-in-7dbd6
firebase database:get /config/blindTestV2Enabled --project quiz-in-7dbd6
```

Les deux doivent afficher `true`.

**9b. Envoyer aux testeurs.** D'abord, dans la Play Console, page « Vue d'ensemble de la publication » : active la **publication gérée**. Ainsi une version validée attend ton clic ([documentation](https://support.google.com/googleplay/android-developer/answer/9859654)). Le test interne n'est pas concerné.

```powershell
cd C:\dev\quiz-in\app
npx eas-cli submit --profile production --platform android --latest
npx eas-cli submit --profile production --platform ios --latest
```

La première envoie en **test interne**, la seconde sur **TestFlight**. Rien n'est public.

**9c. Tester**, sur un Android et un iPhone mis à jour depuis la 1.3.1, avec la vraie box :
- [ ] accueil en cinq lignes, Blur ouvert, « À propos et crédits » affiche 1.4.0 ;
- [ ] une partie de chaque autre jeu, dont une avec le Cast ;
- [ ] Blur, 10 images chacun pour soi, castées, un joueur Android et un iPhone dans le navigateur ;
- [ ] Blur, 10 images en équipes (quatre joueurs) ;
- [ ] Blur, 20 images en « Mélange » ;
- [ ] « Annuler l'image », pause, TV rechargée en pleine question ;
- [ ] zoom fluide et textes lisibles à 3 m ;
- [ ] « À propos et crédits » ouvre la liste des images ;
- [ ] **le parcours des examinateurs** (10b), suivi à la lettre, sans Chromecast ;
- [ ] un téléphone en 1.3.1 rejoint la partie, si tu en as un.

**Si un point échoue :** remets `zoomEnabled` à `false`, n'envoie rien en examen, et corrige. Un défaut de la TV ou du site se corrige sans nouvelle appli.

**Revenir en arrière :** `zoomEnabled` à `false`. Le public n'a rien vu.

### 13.13 Étape 10 : examen, puis publication

**10a. Ce que tu dois préparer**

| Élément | Google Play | App Store |
|---|---|---|
| Notes de version | Oui, 500 caractères au plus | Oui |
| Description mise à jour | Oui | Oui |
| Captures avec Blur | Oui | Oui, au moins en 6,5 ou 6,9 pouces. En 6,9 : 1 320 x 2 868, 1 290 x 2 796 ou 1 260 x 2 736 ([tailles](https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/)) |
| Classification du contenu | Relire le questionnaire : statues antiques nues (Discobole, Pugiliste), tableau de bataille (Waterloo) | Relire la classification d'âge, mêmes points |
| Note pour l'examinateur | Oui (10b) | Oui (10b) |
| Vidéo de démonstration | Lien dans la note, facultatif (10c) | Oui (10c) |
| Politique de confidentialité | Page en ligne avant l'envoi (10d) | Pareil |
| Données collectées | « Sécurité des données » (10e) | « Confidentialité de l'app », mêmes points |
| Crédits des images | Déjà dans l'appli : « À propos et crédits » | Pareil |

**Captures à faire** (5) : accueil avec les cinq jeux ; TV au début du zoom ; TV à la fin du zoom ; téléphone avec les quatre réponses ; choix des thèmes. Prends des images du **domaine public ou CC0**, sans crédit à ajouter : La Grande Vague, Le Colisée, Le Taj Mahal, La Joconde. Pour Apple, plus de la moitié des captures doivent montrer l'appli en marche.

**Notes de version, français (334 caractères) :**

```
Nouveautés de la 1.4 :
• Nouveau jeu : Blur, dans Quiz’in. Une image en très gros plan s’éloigne peu à peu sur la TV : trouve ce que c’est avant les autres. 80 images, 8 thèmes, chacun pour soi ou en équipes.
• Nouvel accueil : les cinq jeux en un coup d’œil.
• Encore plus de quiz, de blind tests et de Bluff.
• Corrections diverses.
```

**English (274 characters), si la fiche a une version anglaise :**

```
What’s new in 1.4:
• New game: Blur, in Quiz’in. An extreme close-up slowly zooms out on the TV: guess what it is before the others. 80 pictures, 8 themes, solo or in teams.
• New home screen: all five games at a glance.
• More quizzes, music quizzes and Bluff.
• Bug fixes.
```

**Description.** Dans « AU PROGRAMME », après Gribouille :

```
• Blur, dans Quiz’in : une image en très gros plan s’éloigne peu à peu sur la TV. Trouve ce que c’est avant les autres.
```

Remplace la ligne des chiffres (à recompter avec 13.5) :

```
De quoi jouer : 70 quiz, 69 blind tests, 33 Bluff et 80 images de Blur.
```

À la fin, avant le contact :

```
Images de Blur : Wikimedia Commons, Rijksmuseum et The Metropolitan Museum of Art, sous licence CC0, CC BY ou dans le domaine public. Auteurs et licences dans l’appli, « À propos et crédits ».
```

Toujours « Blur, dans Quiz'in », jamais « Blur » seul en mot-clé (11.4).

**10b. Note pour les examinateurs : tester sans TV**

La page « Afficher sur un ordinateur » remplace le Chromecast. Un téléphone et un ordinateur suffisent. Même texte pour les deux stores, en anglais : Google l'exige pour ses instructions.
- **App Store Connect :** page de la version, « Informations pour la vérification », champ **Notes** (4 000 octets au plus). Pas de compte à fournir.
- **Play Console :** « Contenu de l'application », rubrique sur les informations de connexion. La page de Google prévoit des instructions d'accès, mais ne dit rien des applis sans compte : regarde ce que le formulaire propose.

```
Quiz'in is a party game: the TV shows the game, and players answer on their phones. No account is needed. The interface is in French; button names are quoted below.

NEW IN 1.4.0
A fifth game, Blur. A close-up picture slowly zooms out on the TV and players pick one of four answers. It works like the existing quiz game. Blur is enabled and can be tested now. We can switch it off from our server if a problem occurs.

HOW TO TEST WITHOUT A TV OR CHROMECAST
You need one phone with the app, and one computer with a web browser.
1. Open the app. On first launch, tap "Passer" (Skip) to close the tutorial.
2. On the home screen, tap "Blur". Keep "Mélange" (Mix) and 10 pictures, tap "Continuer", then "Choisir ce jeu".
3. In the lobby, note the 4-character game code. Tap "Pas de Chromecast ? Autres façons d'afficher", then "Afficher sur un ordinateur". This screen shows a link.
4. Open that link in the computer browser: this page replaces the TV. Go back to the lobby on the phone.
5. Two players are needed. In the lobby, turn on "Je joue aussi" (I play too) and enter any first name.
6. In a second browser tab or window on the computer, open https://quizin-play.web.app, enter the game code and any first name, and join.
7. On the phone, tap "Lancer la partie" (Start). Watch the picture on the computer, and answer on the phone and in the second tab.
8. After each answer, tap "Image suivante" (Next picture) on the phone.

Please keep the app open on the phone during the game. Local network access is only used to find a Chromecast, and is not needed for this test.
Picture credits: "À propos et crédits" at the bottom of the home screen.
```

La vidéo : ajoute « A demo video is attached. », ou son lien. Suis toi-même ces étapes en 9c avant de les envoyer.

**10c. Vidéo de démonstration, à préparer par Loann**

Apple demande d'être prêt à fournir une vidéo quand une fonction dépend d'un matériel. Elle doit montrer **l'appareil et l'appli ensemble** : filme la scène, une capture d'écran vidéo ne suffit pas ([App Review](https://developer.apple.com/distribute/app-review/), [conseils d'Apple](https://developer.apple.com/forums/thread/810791)).

Une à deux minutes, en un seul plan si possible, avec la 1.4.0 de TestFlight sur un **vrai iPhone** :
1. L'iPhone ouvre Quiz'in, l'accueil montre les cinq jeux.
2. Blur, « Mélange », 10 images, « Choisir ce jeu ».
3. « Afficher sur la TV » : la TV affiche le salon.
4. Un second téléphone scanne le QR code et rejoint.
5. « Lancer la partie » : l'image s'éloigne sur la TV, un joueur répond.
6. La bonne réponse, le classement, puis « Image suivante ».

À éviter : visages, prénoms réels, notifications, adresse ou Wi-Fi visibles, musique ou télévision en fond. Joins-la à la version dans App Store Connect, s'il y a un emplacement pour les pièces jointes. Sinon, mets un lien non répertorié dans la note. Pour Google, rien n'indique qu'une vidéo soit attendue : le lien suffit.

**10d. Politique de confidentialité : paragraphe proposé**

**À relire par Loann. Rien n'est changé ni publié.** À placer dans « Prestataires », juste après la phrase sur Deezer :

> Quand tu joues à Blur, l'écran de la partie (la télévision ou l'ordinateur) télécharge les images depuis Cloudflare, le service qui les héberge pour nous. Cloudflare reçoit alors l'adresse IP de cette connexion et des informations techniques, comme le type de navigateur. Il les traite pour envoyer les images et protéger son réseau. Nous ne lui transmettons ni ton prénom, ni tes réponses. Ces données peuvent être traitées hors de l'Union européenne, avec les garanties prévues par Cloudflare : clauses contractuelles types et cadre UE-États-Unis de protection des données. Sa politique est disponible sur cloudflare.com/privacypolicy.

- **La page que voient les gens est celle du site vitrine.** L'adresse `quizin-play.web.app/confidentialite` y renvoie. Le texte est dans `site/i18n/fr.json`. Il faut aussi la version anglaise (`en.json`), l'ancienne page `app/public/confidentialite.html` et la date de mise à jour.
- **À vérifier par toi :** les garanties citées viennent du [contrat de traitement des données de Cloudflare](https://www.cloudflare.com/cloudflare-customer-dpa/) (version 6.4 du 3 avril 2026). Elles n'ont pas été relues en entier, et ce paragraphe n'est pas un avis juridique.
- **Ordre :** ton accord sur le texte, Claude l'ajoute, puis tu publies avec `firebase deploy --only hosting:site --project quiz-in-7dbd6`. À faire au plus tard avant 10f, et de préférence avant 9a.

**10e. Formulaire « Sécurité des données » de Google Play**

Play Console, « Contenu de l'application », « Sécurité des données ». Claude ne voit pas tes réponses actuelles : relis-les avec cette liste ([règles de Google](https://support.google.com/googleplay/android-developer/answer/10787469)).

- [ ] **Ce que Blur change pour l'appli : rien à ajouter, à mon avis.** « Collecter » veut dire envoyer des données depuis l'appli hors du téléphone. Les images sont téléchargées par la page de la TV, pas par l'appli. Google ne dit rien d'une page ouverte sur un autre appareil.
- [ ] **Adresse IP et position :** une position approximative déduite de l'adresse IP doit être déclarée. Quiz'in n'en déduit aucune.
- [ ] **Partage :** l'envoi à un prestataire qui travaille pour toi (Firebase, Cloudflare) n'est pas un « partage ». La collecte, elle, reste à déclarer.
- [ ] **Données déjà envoyées par l'appli :** prénom ou pseudo, réponses, textes du Bluff, dessins et identifiant anonyme. Vérifie qu'ils sont déclarés. Même traitées un court instant, des données envoyées se déclarent dans le formulaire.
- [ ] **Chiffrement en transit :** oui. **Suppression sur demande :** oui, par l'adresse de contact.
- [ ] Le lien de la politique ouvre la page à jour, et ses réponses disent la même chose que le formulaire.

**10f. Envoyer en examen.** Fait par : Loann. Vérifie d'abord que `zoomEnabled` vaut `true` (9a).
- **Google Play :** Test interne, version 1.4.0, « Promouvoir » vers Production, **pourcentage 10 %**, puis envoyer en examen. Compte jusqu'à une semaine.
- **App Store :** nouvelle version 1.4.0, build 15, textes, captures, note. Choisis « **Publier manuellement cette version** » ([documentation](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/select-an-app-store-version-release-option/)), puis envoie.

**Contrôle :** Google range la version dans les modifications « prêtes à être publiées », Apple affiche « En attente de publication par le développeur ».

**Pendant l'examen, laisse Blur ouvert.** En cas de problème grave, la fermeture en urgence (13.14) reste possible à tout moment. Mais l'examinateur verrait alors « Bientôt » à la place du jeu décrit : retire la version de l'examen, ou préviens-le, puis renvoie-la quand Blur est rouvert.

**Revenir en arrière :** retire la version de l'examen dans chaque console. Les joueurs gardent la 1.3.1.

**10g. Publier.** À faire quand les deux stores ont validé. Fait par : Loann. Laisse `zoomEnabled` à `true`.
1. **Google Play :** « Publier les modifications ». 10 % d'abord, 50 % après deux jours calmes, 100 % deux jours plus tard.
2. **App Store :** « Publier cette version ». Compte jusqu'à 24 h.
3. **Dernier contrôle :** la deuxième commande de 9a. `blindTestV2Enabled` doit valoir `true`.
4. Quand Android est à 100 %, puis quand iOS est disponible : `config/appVersion/android/latest`, puis `ios/latest`, à `1.4.0` (guide : `docs/mises-a-jour.md`). Change ces valeurs seules.

**Revenir en arrière :**
- **Dans tous les cas, ferme Blur d'abord** (13.14) : c'est le plus rapide, et cela suffit souvent.
- **Android :** « Interrompre le déploiement ». Ceux qui ont déjà la 1.4.0 la gardent ([documentation](https://support.google.com/googleplay/android-developer/answer/6346149)).
- **iOS :** une version publiée ne se corrige que par une nouvelle, la 1.4.1.

### 13.14 Fermer en urgence et surveiller

**Fermer Blur en moins d'une minute :** console Firebase, projet quiz-in-7dbd6, `config/zoomEnabled`, valeur `false`. Aucune appli à refaire. La ligne redevient « Bientôt », et personne ne peut plus créer ni lancer de partie de Blur. Une partie déjà lancée se termine normalement. Les autres jeux ne changent pas.

**À regarder chaque jour pendant une semaine, puis chaque samedi soir**

| Quoi | Où | Inquiétant si | Que faire |
|---|---|---|---|
| **Connexions simultanées** | Console Firebase, Realtime Database, Utilisation | Plus de 80 sur 100 | Au-delà de 100, les nouveaux téléphones ne se connectent plus, **pour tous les jeux**. Environ 14 parties en même temps suffisent. Ferme Blur pour la soirée, puis décide pour l'offre payante |
| Images | Les lignes de 7a (« Images en erreur ») | Plus de 0 | Renvoie le dossier entier. Si Cloudflare est en panne, ferme Blur |
| Image en retard sur une TV | Retours des joueurs : « L'image arrive… » | Plusieurs foyers | Vérifie Cloudflare. L'hôte peut toujours annuler l'image |
| Plantages | Play Console, Android vitals ; App Store Connect, plantages | Hausse par rapport à la 1.3.1 | Interromps le déploiement Android |
| Avis et e-mails | Les deux stores, ta boîte de contact | Même plainte deux fois | Note le modèle de TV et de téléphone |
| Quota des sites | Console Firebase, Hosting, Utilisation | Proche de 360 Mo par jour | Les images de Blur n'y comptent pas. Cherche un pic de joueurs |

Aucune alerte automatique ne signale une image qui ne charge pas : ces contrôles se font à la main.

### 13.15 Après la sortie, non bloquant

- Ajouter Blur au site vitrine (`site/data/games.json`), puis `firebase deploy --only hosting:site --project quiz-in-7dbd6`.
- Page des statistiques, si elle est en service : `firebase deploy --only hosting:admin --project quiz-in-7dbd6`.
- Garder la branche `prototype-recul` sur le PC un mois, sans jamais la pousser, puis la supprimer.
- Retirer les points médians des autres jeux (11.5), puis étudier la saisie libre (étape 12).

### 13.16 Ce qui n'a pas été vérifié

- L'état réel de la production : règles, `config`, versions en ligne. Les contrôles de 13.3 le montreront.
- Le contrôle 8d sur un `.ipa`, et l'écran d'envoi de fichiers de Cloudflare.
- Les intitulés exacts des consoles de Google, d'Apple et de Firebase : ils peuvent avoir changé.
- La réaction d'Apple à un jeu qui s'ouvre et se ferme à distance : la note (10b) le dit clairement.
- L'emplacement des pièces jointes d'App Store Connect et ses limites, et le formulaire d'instructions de Google pour une appli sans compte.
- Le parcours des examinateurs (10b) : écrit d'après le code, pas encore suivi sur un téléphone.
- Le typage et le style de l'appli fusionnée : un fichier généré par Expo manquait dans la copie. L'étape 2c les contrôle.
- Les tests des règles après la fusion : pas lancés dans la copie. L'étape 2c les lance.
