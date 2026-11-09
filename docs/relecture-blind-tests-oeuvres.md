# Relecture : l’œuvre en premier dans les blind tests Disney, films et séries

Sujet 3. Tableau validé le 9 novembre 2026, **appliqué dans `content/`** (voir « Appliqué » à la fin). **Rien n’est
importé** : le développeur décide quand importer `/questions` (`/quizzes` ne change pas pour ces 4 blind tests).

## Ce qui change

- **Propositions** : « Œuvre – Auteur ou interprète », bonnes et mauvaises (ligne 1 = l’œuvre, en gros ; ligne 2 = l’auteur).
  L’affichage coupe déjà au « – » : rien à changer dans les écrans, même pour les apps déjà publiées.
- **Énoncé** : « De quel Disney ? » ou « De quel film ou de quelle série ? », à toutes les questions (`ask` passe à `title`).
- **Données** : `music.work` (l’œuvre de la bonne réponse, jamais importé ; l’œuvre et ses autres noms vont dans
  `acceptedAnswers` pour la Réponse libre ; le vrai titre du morceau reste accepté) et `decoyTracks` (titre et artiste réels des mauvaises propositions, pour `npm run music:decoys`).
- **Règles du build pour ces 4 blind tests** : l’unicité porte sur le morceau (titre réel) et non sur le texte affiché ;
  **jamais deux fois la même œuvre dans une question** ; **une œuvre dans 2 questions au plus** par blind test ; artistes
  toujours tous différents dans un blind test.
- **Sources** : l’album Deezer de chaque morceau (lien vers le morceau). Quand c’est une compilation ou un best-of, l’œuvre
  vient de la chanson elle-même (indiqué en remarque).

## Tes réponses du 9 novembre, appliquées au tableau

1. **dsm-06** : « Nous sommes un » (Le Roi Lion 2) remplacé par « Creuse encore et encore » (La Princesse et la
   Grenouille) : deux propositions de la même saga dans une question s’éliminent ensemble (décision à la validation).
2. **Chansons reprises par un film** (Fly, Tubular Bells, Stuck in the Middle with You, All Star, Bang Bang, Chi Mai) :
   l’œuvre qui les a rendues célèbres. Ce sont toutes des **mauvaises propositions** : un alias ne sert qu’à la bonne
   réponse (Réponse libre), il n’y a donc rien à ajouter pour elles. Aucune bonne réponse n’est dans ce cas.
3. **Toy Story, Ratatouille et Coco** (Pixar) sous « De quel Disney ? » : gardés.
4. **La saga à l’affichage**, les épisodes en alias pour les bonnes réponses concernées (fsm-04, bof-01, bof-02,
   bof-05). Titres anglais courants aussi acceptés (Frozen, The Lion King, Pirates of the Caribbean…) : ligne « Réponse
   libre » sous chaque question. Aucune collision : le build refuse qu’un alias fasse accepter une mauvaise proposition.
5. **Seconde passe** : chaque œuvre dans 2 questions au plus par blind test (18 remplacements en tout).

## Vérification : une mauvaise proposition peut-elle être vraie ?

Pour chaque question, j’ai vérifié que le morceau entendu n’appartient à aucune des œuvres des mauvaises propositions
(chanson reprise dans une suite, une série ou un autre film), et que chaque mauvaise proposition ne désigne pas l’œuvre
du morceau entendu.

- **Cas trouvé, remplacé : fsm-08.** On entend « Never Ending Story » (Limahl) ; « Stranger Things » était proposé, or la
  chanson est une scène célèbre de la saison 3 de Stranger Things. Remplacée par Robin des Bois, prince des voleurs.
- **Cas douteux restants, à ta décision :**
  - **dsm-01, « Notre terre » (Vaiana)** : je ne connais cette chanson que par l’album Deezer de Vaiana ; pas d’autre
    source trouvée. Ce n’est pas le film du morceau entendu (Le Roi Lion) : aucun risque qu’elle soit vraie, seulement
    une source unique.
  - **bof-06, « Stranger Things »** (mauvaise proposition, on entend « Gonna Fly Now » de Rocky) : sans rapport, gardé.
  - **dsn-02, « Hakuna Matata »** (bonne réponse, Le Roi Lion) : la chanson revient dans Le Roi Lion 3, qui n’est pas
    proposé : sans risque.
- Le morceau peu connu « Le Monde qui est le mien » (Hercule, source unique : l’album Deezer) est retiré de **dsm-07**
  seulement ; il reste dans **dsn-09**, où Hercule est dans 2 questions (limite respectée) et où il ne peut pas être vrai
  (on entend Pocahontas). À remplacer seulement si tu le demandes.

## Contrôles sur le tableau proposé

- Aucune œuvre en double dans une question, aucune œuvre dans plus de 2 questions d’un blind test, aucun morceau ni artiste en double dans un blind test.
- Aucun remplaçant n’est la bonne réponse d’un autre blind test, ni déjà présent dans son blind test.
- Remplaçants déjà vérifiés chez Deezer (cache `music-check/decoys.json`) ou trouvés par une recherche Deezer du
  9 novembre 2026 (extrait disponible, non explicite) : Try Everything (seule édition : bande originale de Zootopie,
  édition japonaise, chanson originale en anglais), Quand on prie la bonne étoile, Sous les apparences, Ne m’oublie pas
  (« Berceuse » sur Deezer), Bling-bling, En chemin, Chanson magique et Supercalifragilistic (compilations).
  `npm run music:decoys` les revérifiera à l’application.

## Œuvres présentes dans 2 questions d’un même blind test

- `disney-facile` : Le Roi Lion (dsn-01, dsn-02) ; Raiponce (dsn-01, dsn-06) ; La Reine des Neiges (dsn-01, dsn-02) ; Mulan (dsn-02, dsn-05) ; Hercule (dsn-03, dsn-09) ; La Reine des Neiges 2 (dsn-03, dsn-05) ; Aladdin (dsn-03, dsn-06) ; La Belle et la Bête (dsn-04, dsn-10) ; La Petite Sirène (dsn-04, dsn-05) ; Vaiana (dsn-04, dsn-07) ; Le Livre de la jungle (dsn-05, dsn-06) ; Mary Poppins (dsn-06, dsn-10) ; Blanche-Neige et les Sept Nains (dsn-07, dsn-08) ; Les Aristochats (dsn-07, dsn-10).
- `disney-mixte` : Vaiana (dsm-01, dsm-03) ; La Reine des Neiges (dsm-01, dsm-10) ; Aladdin (dsm-01, dsm-04) ; Le Roi Lion (dsm-01, dsm-06) ; Raiponce (dsm-02, dsm-05) ; La Reine des Neiges 2 (dsm-02, dsm-05) ; Tarzan (dsm-02, dsm-09) ; Blanche-Neige et les Sept Nains (dsm-03, dsm-04) ; La Petite Sirène (dsm-03, dsm-06) ; Hercule (dsm-03, dsm-06) ; La Belle et la Bête (dsm-04, dsm-09) ; Le Livre de la jungle (dsm-05, dsm-10) ; La Princesse et la Grenouille (dsm-06, dsm-08) ; Le Bossu de Notre-Dame (dsm-07, dsm-08) ; Mulan (dsm-07, dsm-09).
- `films-series-mixte` : Le Seigneur des anneaux (fsm-03, fsm-10).
- `musiques-films-series-facile` : Le Seigneur des anneaux (bof-01, bof-05).

## Disney : les chansons cultes (`disney-facile`)

Énoncé proposé pour toutes les questions : **« De quel Disney ? »** (aujourd’hui « Quel est ce titre ? » ou « Quel artiste ? »).

| Question | Proposition actuelle | Proposition proposée | Source (album Deezer) | Remarque |
|---|---|---|---|---|
| dsn-01 | L'Amour Brille Sous Les Étoiles – Maïdi Roth | Le Roi Lion – Maïdi Roth | [Le Roi Lion (Deluxe Collection - Lion King)](https://www.deezer.com/track/13277560) |  |
| dsn-01 | Où est la vraie vie? – Maéva Méline | Raiponce – Maéva Méline | [Raiponce](https://www.deezer.com/track/595453762) |  |
| dsn-01 | Libérée, délivrée – Anaïs Delva ✓ | La Reine des Neiges – Anaïs Delva | [La Reine des Neiges (Bande Originale Française du Film)](https://www.deezer.com/track/72427143) | **bonne réponse** |
| dsn-01 | ~~Je Voudrais un Bonhomme de Neige – Coralie Thuilier~~ | **Toy Story – CharlElie Couture** (morceau : Je Suis Ton Ami) | [Toy Story Music Mania](https://www.deezer.com/track/6493927) | **remplace « Je Voudrais un Bonhomme de Neige – Coralie Thuilier » : La Reine des Neiges deux fois dans la question** ; Pixar ; compilation Deezer « Toy Story Music Mania » |
| dsn-01 | | *Réponse libre : « La Reine des Neiges »* ; aussi acceptés : « Frozen » ; le titre du morceau « Libérée, délivrée » | |  |
| dsn-02 | ~~L’Amour Est un Cadeau – Guillaume Beaujolais~~ | **Tarzan – Frédérique Tirmont** (morceau : Toujours Dans Mon Coeur) | [Tarzan Original Soundtrack](https://www.deezer.com/track/3118068) | **remplace « L’Amour Est un Cadeau – Guillaume Beaujolais » : La Reine des Neiges deux fois dans la question** |
| dsn-02 | Hakuna Matata – Dimitri Rougeul ✓ | Le Roi Lion – Dimitri Rougeul | [The Lion King: Special Edition Original Soundtrack (French Version)](https://www.deezer.com/track/3117861) | **bonne réponse** |
| dsn-02 | Comme un homme – Patrick Fiori | Mulan – Patrick Fiori | [Mulan (Bande originale française du Film)](https://www.deezer.com/track/85268734) |  |
| dsn-02 | Le Renouveau – Emmylou Homs | La Reine des Neiges – Emmylou Homs | [La Reine des Neiges (Bande Originale Française du Film)](https://www.deezer.com/track/72427141) |  |
| dsn-02 | | *Réponse libre : « Le Roi Lion »* ; aussi acceptés : « The Lion King » ; le titre du morceau « Hakuna Matata » | |  |
| dsn-03 | Nous Sommes Un – Kelly Marot | Le Roi Lion 2 – Kelly Marot | [Le Roi Lion (Deluxe Collection - Lion King)](https://www.deezer.com/track/13277562) | album Deezer « Le Roi Lion (Deluxe Collection) », qui réunit les deux films : « We Are One » est du Roi Lion 2 |
| dsn-03 | De Zéro En Héros – Mimi Félixine | Hercule – Mimi Félixine | [Hercules Original Soundtrack](https://www.deezer.com/track/3118334) |  |
| dsn-03 | Dans un autre monde – Charlotte Hervieux | La Reine des Neiges 2 – Charlotte Hervieux | [La Reine des Neiges 2 (Bande Originale Française du Film/Deluxe Edition)](https://www.deezer.com/track/804009232) |  |
| dsn-03 | Ce rêve bleu – Karine Costa ✓ | Aladdin – Karine Costa | [La Magie De Disney](https://www.deezer.com/track/4588779) | **bonne réponse** ; compilation Deezer : œuvre d’après la chanson |
| dsn-03 | | *Réponse libre : « Aladdin »* ; le titre du morceau « Ce rêve bleu » | |  |
| dsn-04 | Histoire éternelle – Lucie Dolène ✓ | La Belle et la Bête – Lucie Dolène | [La Belle et La Bête](https://www.deezer.com/track/84363781) | **bonne réponse** |
| dsn-04 | Partir là-bas – Claire Guyot | La Petite Sirène – Claire Guyot | [La Petite Sirène (Bande originale française du Film)](https://www.deezer.com/track/84363853) |  |
| dsn-04 | ~~Soyez Prêtes – Jean Piat~~ | **Frère des ours – Phil Collins** (morceau : En Chemin) | [Brother Bear Original Soundtrack](https://www.deezer.com/track/3118376) | **remplace « Soyez Prêtes – Jean Piat » : Le Roi Lion dans plus de 2 questions du blind test** ; version française chantée par Phil Collins |
| dsn-04 | ~~En Été – Emmanuel Curtil~~ | **Vaiana – Adrien Antoine** (morceau : Bling-bling) | [Vaiana - La Légende du Bout du Monde (Bande originale française du Film/Édition Deluxe)](https://www.deezer.com/track/136864440) | **remplace « En Été – Emmanuel Curtil » : La Reine des Neiges dans plus de 2 questions du blind test** |
| dsn-04 | | *Réponse libre : « La Belle et la Bête »* ; aussi acceptés : « Beauty and the Beast » ; le titre du morceau « Histoire éternelle » | |  |
| dsn-05 | Honneur à tous – Marie-Thérèse Orain | Mulan – Marie-Thérèse Orain | [Mulan (Bande originale française du Film)](https://www.deezer.com/track/85268730) |  |
| dsn-05 | La patrouille des éléphants – Pierre Marret | Le Livre de la jungle – Pierre Marret | [The Jungle Book Original Soundtrack (French Version)](https://www.deezer.com/track/3117874) |  |
| dsn-05 | J'ai perdu le nord – Donald Reignoux | La Reine des Neiges 2 – Donald Reignoux | [La Reine des Neiges 2 (Bande Originale Française du Film/Deluxe Edition)](https://www.deezer.com/track/804009272) |  |
| dsn-05 | Sous l'océan – Henri Salvador ✓ | La Petite Sirène – Henri Salvador | [La Magie De Disney](https://www.deezer.com/track/4588774) | **bonne réponse** ; compilation Deezer : œuvre d’après la chanson |
| dsn-05 | | *Réponse libre : « La Petite Sirène »* ; aussi acceptés : « The Little Mermaid » ; le titre du morceau « Sous l'océan » | |  |
| dsn-06 | Nuits d'Arabie – Bernard Alane | Aladdin – Bernard Alane | [Aladdin (Bande Originale Française du Film)](https://www.deezer.com/track/668944902) |  |
| dsn-06 | Il en faut peu pour être heureux – Jean Stout ✓ | Le Livre de la jungle – Jean Stout | [The Jungle Book Original Soundtrack (French Version)](https://www.deezer.com/track/3117875) | **bonne réponse** |
| dsn-06 | N’écoute que moi – Sophie Delmas | Raiponce – Sophie Delmas | [Raiponce](https://www.deezer.com/track/595453772) |  |
| dsn-06 | ~~Réflexion – Marie Galey~~ | **Mary Poppins – Eliane Thibault** (morceau : Supercalifragilistic) | [Les 100 Plus Belles Chansons Disney (5 Vol.)](https://www.deezer.com/track/598063722) | **remplace « Réflexion – Marie Galey » : Mulan dans plus de 2 questions du blind test** ; compilation Deezer « Les 100 plus belles chansons Disney » ; titre Deezer « Supercalifragilistic (De "Mary Poppins") » |
| dsn-06 | | *Réponse libre : « Le Livre de la jungle »* ; aussi acceptés : « The Jungle Book » ; le titre du morceau « Il en faut peu pour être heureux » | |  |
| dsn-07 | Sifflez en travaillant – Rachel Pignot | Blanche-Neige et les Sept Nains – Rachel Pignot | [Blanche Neige et les Septs Nains](https://www.deezer.com/track/578513132) |  |
| dsn-07 | ~~Gaston – Jean-Claude Corbel~~ | **Pinocchio – Christiane Legrand** (morceau : Quand on prie la bonne étoile) | [Pinocchio](https://www.deezer.com/track/714369262) | **remplace « Gaston – Jean-Claude Corbel » : La Belle et la Bête dans plus de 2 questions du blind test** |
| dsn-07 | Le bleu lumière – Cerise Calixte ✓ | Vaiana – Cerise Calixte | [Vaiana - La Légende du Bout du Monde (Bande originale française du Film/Édition Deluxe)](https://www.deezer.com/track/136864432) | **bonne réponse** |
| dsn-07 | Les Aristochats – Maurice Chevalier | Les Aristochats – Maurice Chevalier | [La Magie De Disney](https://www.deezer.com/track/4588772) | compilation Deezer : chanson-titre du film |
| dsn-07 | | *Réponse libre : « Vaiana »* ; aussi acceptés : « Moana », « Vaiana, la légende du bout du monde » ; le titre du morceau « Le bleu lumière » | |  |
| dsn-08 | Ne parlons pas de Bruno – Sharon Laloum ✓ | Encanto – Sharon Laloum | [Encanto: La fantastique famille Madrigal (Bande Originale Française du Film)](https://www.deezer.com/track/1550795112) | **bonne réponse** |
| dsn-08 | Heigh-Ho! – Jean-Claude Donda | Blanche-Neige et les Sept Nains – Jean-Claude Donda | [La Magie De Disney](https://www.deezer.com/track/4588794) | compilation Deezer : œuvre d’après la chanson |
| dsn-08 | ~~Prince Ali – Richard Darbois~~ | **Coco – Damien Ferrette** (morceau : Ne m'oublie pas) | [Coco (Bande Originale Française du Film)](https://www.deezer.com/track/430264262) | **remplace « Prince Ali – Richard Darbois » : Aladdin dans plus de 2 questions du blind test** ; Pixar |
| dsn-08 | Au Bout du Rêve – China Moses | La Princesse et la Grenouille – China Moses | [La Princesse Et La Grenouille (The Princess & The Frog) (Incl. Booklet)](https://www.deezer.com/track/105650920) |  |
| dsn-08 | | *Réponse libre : « Encanto »* ; aussi acceptés : « Encanto, la fantastique famille Madrigal » ; le titre du morceau « Ne parlons pas de Bruno » ou « On ne parle pas de Bruno » | |  |
| dsn-09 | L'air du vent – Laura Mayne ✓ | Pocahontas – Laura Mayne | [Pocahontas, Une Légende Indienne (Bande Originale Française du Film)](https://www.deezer.com/track/714372202) | **bonne réponse** |
| dsn-09 | Le Festin – Camille | Ratatouille – Camille | [Ratatouille Original Soundtrack (International Version)](https://www.deezer.com/track/3107455) | Pixar |
| dsn-09 | Rien qu'un Jour – Francis Lalanne | Le Bossu de Notre-Dame – Francis Lalanne | [The Hunchback Of Notre Dame Original Soundtrack (French Version)](https://www.deezer.com/track/3117953) |  |
| dsn-09 | Le Monde Qui Est Le Mien – Emmanuel Dahl | Hercule – Emmanuel Dahl | [Hercules Original Soundtrack](https://www.deezer.com/track/3118330) | album Deezer « Hercules Original Soundtrack » (version française) ; chanson peu connue, aucune autre source trouvée |
| dsn-09 | | *Réponse libre : « Pocahontas »* ; aussi acceptés : « Pocahontas, une légende indienne » ; le titre du morceau « L'air du vent » ou « Les couleurs du vent » | |  |
| dsn-10 | Chem-chem Cheminée – Michel Roux | Mary Poppins – Michel Roux | [La Magie De Disney](https://www.deezer.com/track/4588804) | compilation Deezer : œuvre d’après la chanson |
| dsn-10 | Je ne savais pas – Bénédicte Lecroard | La Belle et la Bête – Bénédicte Lecroard | [La Belle et La Bête](https://www.deezer.com/track/84363775) |  |
| dsn-10 | Tout le monde veut devenir un cat – José Germain ✓ | Les Aristochats – José Germain | [La Magie De Disney](https://www.deezer.com/track/4588793) | **bonne réponse** ; compilation Deezer : œuvre d’après la chanson |
| dsn-10 | ~~L'histoire de la vie – Debbie Davis~~ | **Zootopie – Shakira** (morceau : Try Everything) | [Zootopia (Original Motion Picture Soundtrack / Japanese version)](https://www.deezer.com/track/586860862) | **remplace « L'histoire de la vie – Debbie Davis » : Le Roi Lion dans plus de 2 questions du blind test** |
| dsn-10 | | *Réponse libre : « Les Aristochats »* ; aussi acceptés : « The Aristocats » ; le titre du morceau « Tout le monde veut devenir un cat » | |  |

## Disney : tous niveaux (`disney-mixte`)

Énoncé proposé pour toutes les questions : **« De quel Disney ? »** (aujourd’hui « Quel est ce titre ? » ou « Quel artiste ? »).

| Question | Proposition actuelle | Proposition proposée | Source (album Deezer) | Remarque |
|---|---|---|---|---|
| dsm-01 | Notre terre – Jean-Luc Guizonne | Vaiana – Jean-Luc Guizonne | [Vaiana - La Légende du Bout du Monde (Bande originale française du Film/Édition Deluxe)](https://www.deezer.com/track/136864430) | album Deezer de Vaiana ; chanson peu connue, aucune autre source trouvée |
| dsm-01 | Le Cœur de Glace – Cast of Frozen | La Reine des Neiges – Cast of Frozen | [La Reine des Neiges (Bande Originale Française du Film)](https://www.deezer.com/track/72427139) |  |
| dsm-01 | Le vaurien – Alan Menken | Aladdin – Alan Menken | [Aladdin (Bande Originale Française du Film)](https://www.deezer.com/track/668944932) | album Deezer d’Aladdin, aussi dans une notice de la bibliothèque de Grenoble (https://bm-grenoble.fr/doc/SYRACUSE/1014862) |
| dsm-01 | Je Voudrais Déjà être Roi – Dimitri Rougeul ✓ | Le Roi Lion – Dimitri Rougeul | [Le Roi Lion (Deluxe Collection - Lion King)](https://www.deezer.com/track/13277557) | **bonne réponse** |
| dsm-01 | | *Réponse libre : « Le Roi Lion »* ; aussi acceptés : « The Lion King » ; le titre du morceau « Je Voudrais Déjà être Roi » | |  |
| dsm-02 | Je veux y croire – Maéva Méline ✓ | Raiponce – Maéva Méline | [Raiponce](https://www.deezer.com/track/595453812) | **bonne réponse** |
| dsm-02 | ~~Point d'avenir sans nous – Emmylou Homs~~ | **Zootopie – Shakira** (morceau : Try Everything) | [Zootopia (Original Motion Picture Soundtrack / Japanese version)](https://www.deezer.com/track/586860862) | **remplace « Point d'avenir sans nous – Emmylou Homs » : La Reine des Neiges 2 deux fois dans la question** |
| dsm-02 | Dans un autre monde – Charlotte Hervieux | La Reine des Neiges 2 – Charlotte Hervieux | [La Reine des Neiges 2 (Bande Originale Française du Film/Deluxe Edition)](https://www.deezer.com/track/804009232) |  |
| dsm-02 | Toujours Dans Mon Coeur – Frédérique Tirmont | Tarzan – Frédérique Tirmont | [Tarzan Original Soundtrack](https://www.deezer.com/track/3118068) |  |
| dsm-02 | | *Réponse libre : « Raiponce »* ; aussi acceptés : « Tangled » ; le titre du morceau « Je veux y croire » | |  |
| dsm-03 | Pour les hommes – Anthony Kavanagh ✓ | Vaiana – Anthony Kavanagh | [Vaiana - La Légende du Bout du Monde (Bande originale française du Film/Édition Deluxe)](https://www.deezer.com/track/136864438) | **bonne réponse** |
| dsm-03 | Un jour, mon prince viendra – Rachel Pignot | Blanche-Neige et les Sept Nains – Rachel Pignot | [La Magie De Disney](https://www.deezer.com/track/4588791) | compilation Deezer : œuvre d’après la chanson |
| dsm-03 | Embrasse-la – Henri Salvador | La Petite Sirène – Henri Salvador | [La Petite Sirène (Bande originale française du Film)](https://www.deezer.com/track/84363863) |  |
| dsm-03 | Le Gospel Pur II – Assitan Dembele | Hercule – Assitan Dembele | [Hercules Original Soundtrack](https://www.deezer.com/track/3118328) |  |
| dsm-03 | | *Réponse libre : « Vaiana »* ; aussi acceptés : « Moana », « Vaiana, la légende du bout du monde » ; le titre du morceau « Pour les hommes » | |  |
| dsm-04 | Gaston – Jean-Claude Corbel | La Belle et la Bête – Jean-Claude Corbel | [La Belle et La Bête](https://www.deezer.com/track/84363769) |  |
| dsm-04 | Je suis ton meilleur ami – Richard Darbois ✓ | Aladdin – Richard Darbois | [Aladdin (Bande Originale Française du Film)](https://www.deezer.com/track/668944952) | **bonne réponse** |
| dsm-04 | Les Aristochats – Maurice Chevalier | Les Aristochats – Maurice Chevalier | [La Magie De Disney](https://www.deezer.com/track/4588772) | compilation Deezer : chanson-titre du film |
| dsm-04 | Heigh-Ho! – Jean-Claude Donda | Blanche-Neige et les Sept Nains – Jean-Claude Donda | [La Magie De Disney](https://www.deezer.com/track/4588794) | compilation Deezer : œuvre d’après la chanson |
| dsm-04 | | *Réponse libre : « Aladdin »* ; le titre du morceau « Je suis ton meilleur ami » | |  |
| dsm-05 | Être un homme comme vous – Jean Stout ✓ | Le Livre de la jungle – Jean Stout | [The Jungle Book Original Soundtrack (French Version)](https://www.deezer.com/track/3117876) | **bonne réponse** |
| dsm-05 | J'ai perdu le nord – Donald Reignoux | La Reine des Neiges 2 – Donald Reignoux | [La Reine des Neiges 2 (Bande Originale Française du Film/Deluxe Edition)](https://www.deezer.com/track/804009272) |  |
| dsm-05 | ~~La patrouille des éléphants – Pierre Marret~~ | **Coco – Damien Ferrette** (morceau : Ne m'oublie pas) | [Coco (Bande Originale Française du Film)](https://www.deezer.com/track/430264262) | **remplace « La patrouille des éléphants – Pierre Marret » : Le Livre de la jungle deux fois dans la question** ; Pixar |
| dsm-05 | N’écoute que moi – Sophie Delmas | Raiponce – Sophie Delmas | [Raiponce](https://www.deezer.com/track/595453772) |  |
| dsm-05 | | *Réponse libre : « Le Livre de la jungle »* ; aussi acceptés : « The Jungle Book » ; le titre du morceau « Être un homme comme vous » | |  |
| dsm-06 | Partir là-bas – Claire Guyot | La Petite Sirène – Claire Guyot | [La Petite Sirène (Bande originale française du Film)](https://www.deezer.com/track/84363853) |  |
| dsm-06 | ~~Nous Sommes Un – Kelly Marot~~ | **La Princesse et la Grenouille – Liane Foly** (morceau : Creuse encore et encore) | [La Princesse Et La Grenouille (The Princess & The Frog) (Incl. Booklet)](https://www.deezer.com/track/105650930) | **remplace « Nous Sommes Un – Kelly Marot » : Le Roi Lion 2 et Le Roi Lion dans la même question : même saga, les deux s’éliminent ensemble** |
| dsm-06 | Jamais Je N'avouerai – Mimi Félixine ✓ | Hercule – Mimi Félixine | [Hercules Original Soundtrack](https://www.deezer.com/track/3118335) | **bonne réponse** |
| dsm-06 | Soyez Prêtes – Jean Piat | Le Roi Lion – Jean Piat | [Le Roi Lion (Deluxe Collection - Lion King)](https://www.deezer.com/track/13277558) |  |
| dsm-06 | | *Réponse libre : « Hercule »* ; aussi acceptés : « Hercules » ; le titre du morceau « Jamais Je N'avouerai » | |  |
| dsm-07 | Rien qu'un Jour – Francis Lalanne | Le Bossu de Notre-Dame – Francis Lalanne | [The Hunchback Of Notre Dame Original Soundtrack (French Version)](https://www.deezer.com/track/3117953) |  |
| dsm-07 | ~~Le Monde Qui Est Le Mien – Emmanuel Dahl~~ | **Cendrillon – Claude Chantal** (morceau : Chanson Magique) | [Disney: Les 50 Plus Belles Chansons (3 Vol.)](https://www.deezer.com/track/76278116) | **remplace « Le Monde Qui Est Le Mien – Emmanuel Dahl » : Hercule dans plus de 2 questions du blind test ; morceau peu connu, source unique** ; compilation Deezer « Disney : Les 50 plus belles chansons » ; titre Deezer « Chanson Magique (De "Cendrillon") », version française de « Bibbidi-Bobbidi-Boo » |
| dsm-07 | Une belle fille à aimer – Marie Galey ✓ | Mulan – Marie Galey | [Mulan (Bande originale française du Film)](https://www.deezer.com/track/85268736) | **bonne réponse** |
| dsm-07 | Chem-chem Cheminée – Michel Roux | Mary Poppins – Michel Roux | [La Magie De Disney](https://www.deezer.com/track/4588804) | compilation Deezer : œuvre d’après la chanson |
| dsm-07 | | *Réponse libre : « Mulan »* ; le titre du morceau « Une belle fille à aimer » | |  |
| dsm-08 | Au Bout du Rêve – China Moses | La Princesse et la Grenouille – China Moses | [La Princesse Et La Grenouille (The Princess & The Frog) (Incl. Booklet)](https://www.deezer.com/track/105650920) |  |
| dsm-08 | Les Cloches de Notre-Dame – Bernard Alane ✓ | Le Bossu de Notre-Dame – Bernard Alane | [The Hunchback Of Notre Dame Original Soundtrack (French Version)](https://www.deezer.com/track/3117952) | **bonne réponse** |
| dsm-08 | Le Festin – Camille | Ratatouille – Camille | [Ratatouille Original Soundtrack (International Version)](https://www.deezer.com/track/3107455) | Pixar |
| dsm-08 | ~~En Été – Emmanuel Curtil~~ | **Encanto – Ana Ka** (morceau : Sous les apparences) | [Encanto: La fantastique famille Madrigal (Bande Originale Française du Film)](https://www.deezer.com/track/1550795102) | **remplace « En Été – Emmanuel Curtil » : La Reine des Neiges dans plus de 2 questions du blind test** |
| dsm-08 | | *Réponse libre : « Le Bossu de Notre-Dame »* ; aussi acceptés : « The Hunchback of Notre Dame » ; le titre du morceau « Les Cloches de Notre-Dame » | |  |
| dsm-09 | Je ne savais pas – Bénédicte Lecroard | La Belle et la Bête – Bénédicte Lecroard | [La Belle et La Bête](https://www.deezer.com/track/84363775) |  |
| dsm-09 | ~~L'histoire de la vie – Debbie Davis~~ | **Pinocchio – Christiane Legrand** (morceau : Quand on prie la bonne étoile) | [Pinocchio](https://www.deezer.com/track/714369262) | **remplace « L'histoire de la vie – Debbie Davis » : Le Roi Lion dans plus de 2 questions du blind test** |
| dsm-09 | Comme un homme – Patrick Fiori | Mulan – Patrick Fiori | [Mulan (Bande originale française du Film)](https://www.deezer.com/track/85268734) |  |
| dsm-09 | Jungle Jazz – Phil Collins ✓ | Tarzan – Phil Collins | [Tarzan Original Soundtrack](https://www.deezer.com/track/3118070) | **bonne réponse** |
| dsm-09 | | *Réponse libre : « Tarzan »* ; le titre du morceau « Jungle Jazz » | |  |
| dsm-10 | L’Amour Est un Cadeau – Guillaume Beaujolais | La Reine des Neiges – Guillaume Beaujolais | [La Reine des Neiges (Bande Originale Française du Film)](https://www.deezer.com/track/72427142) |  |
| dsm-10 | Á Upendi – MARCEL BOUNGOU ✓ | Le Roi Lion 2 – Marcel Boungou | [Le Roi Lion (Deluxe Collection - Lion King)](https://www.deezer.com/track/13277563) | **bonne réponse** ; orthographe affichée « Marcel Boungou » (Deezer : « MARCEL BOUNGOU ») ; album Deezer « Le Roi Lion (Deluxe Collection) », qui réunit les deux films ; « Upendi » est du Roi Lion 2 (alias déjà dans le contenu) |
| dsm-10 | Je Suis Ton Ami – CharlElie Couture | Toy Story – CharlElie Couture | [Toy Story Music Mania](https://www.deezer.com/track/6493927) | Pixar ; compilation Deezer « Toy Story Music Mania » |
| dsm-10 | ~~Je Voudrais un Bonhomme de Neige – Coralie Thuilier~~ | **Le Livre de la jungle – Pierre Marret** (morceau : La patrouille des éléphants) | [The Jungle Book Original Soundtrack (French Version)](https://www.deezer.com/track/3117874) | **remplace « Je Voudrais un Bonhomme de Neige – Coralie Thuilier » : La Reine des Neiges deux fois dans la question ; Mulan déjà dans 2 questions** |
| dsm-10 | | *Réponse libre : « Le Roi Lion 2 »* ; aussi acceptés : « Le Roi Lion 2 : L'Honneur de la tribu », « The Lion King 2 », « Simba's Pride » ; le titre du morceau « Á Upendi » | |  |

## Films et séries : tous niveaux (`films-series-mixte`)

Énoncé proposé pour toutes les questions : **« De quel film ou de quelle série ? »** (aujourd’hui « Quel est ce titre ? » ou « Quel artiste ? »).

| Question | Proposition actuelle | Proposition proposée | Source (album Deezer) | Remarque |
|---|---|---|---|---|
| fsm-01 | Cornfield Chase – Hans Zimmer ✓ | Interstellar – Hans Zimmer | [Interstellar (Original Motion Picture Soundtrack) (Expanded Edition)](https://www.deezer.com/track/1137370842) | **bonne réponse** |
| fsm-01 | Lily's Theme – Alexandre Desplat | Harry Potter – Alexandre Desplat | [Harry Potter and the Deathly Hallows, Pt. 2 (Original Motion Picture Soundtrack)](https://www.deezer.com/track/647394572) | Les Reliques de la Mort, 2e partie |
| fsm-01 | Test Drive – John Powell | Dragons – John Powell | [How To Train Your Dragon (Music From The Motion Picture)](https://www.deezer.com/track/119437636) |  |
| fsm-01 | For The Love Of A Princess – James Horner | Braveheart – James Horner | [Braveheart (Original Motion Picture Soundtrack)](https://www.deezer.com/track/65442214) |  |
| fsm-01 | | *Réponse libre : « Interstellar »* ; le titre du morceau « Cornfield Chase » | |  |
| fsm-02 | Let's Hear It for the Boy – Deniece Williams | Footloose – Deniece Williams | [Essential - 80's Love](https://www.deezer.com/track/10357261) | compilation Deezer : chanson écrite pour Footloose (1984) |
| fsm-02 | Arrival to Earth – Steve Jablonsky | Transformers – Steve Jablonsky | [Transformers: The Score](https://www.deezer.com/track/3583337) | film de 2007 |
| fsm-02 | Top Gun Anthem – Harold Faltermeyer | Top Gun – Harold Faltermeyer | [The Best of Harold Faltermeyer Composers Cut, Vol. 1](https://www.deezer.com/track/131085564) | compilation Deezer : œuvre d’après le titre |
| fsm-02 | The Good, The Bad And The Ugly – Ennio Morricone ✓ | Le Bon, la Brute et le Truand – Ennio Morricone | [The Good, The Bad And The Ugly (Original Motion Picture Soundtrack / Remastered & Expanded)](https://www.deezer.com/track/3089012) | **bonne réponse** |
| fsm-02 | | *Réponse libre : « Le Bon, la Brute et le Truand »* ; aussi acceptés : « The Good, the Bad and the Ugly » ; le titre du morceau « The Good, The Bad And The Ugly » | |  |
| fsm-03 | The Breaking of the Fellowship – Howard Shore | Le Seigneur des anneaux – Howard Shore | [The Lord of the Rings: The Fellowship of the Ring (Original Motion Picture Soundtrack)](https://www.deezer.com/track/14628831) | La Communauté de l’anneau |
| fsm-03 | Married Life – Michael Giacchino | Là-haut – Michael Giacchino | [Up (Original Motion Picture Soundtrack)](https://www.deezer.com/track/4232526) |  |
| fsm-03 | Any Other Name – Thomas Newman | American Beauty – Thomas Newman | [American Beauty (Original Motion Picture Score)](https://www.deezer.com/track/561867102) |  |
| fsm-03 | Light of the Seven – Ramin Djawadi ✓ | Game of Thrones – Ramin Djawadi | [Game of Thrones (Music from the HBO® Series - Season 6)](https://www.deezer.com/track/127563043) | **bonne réponse** |
| fsm-03 | | *Réponse libre : « Game of Thrones »* ; aussi acceptés : « Le Trône de fer » ; le titre du morceau « Light of the Seven » | |  |
| fsm-04 | The Avengers – Alan Silvestri | Avengers – Alan Silvestri | [The Avengers (Original Motion Picture Soundtrack)](https://www.deezer.com/track/17840804) |  |
| fsm-04 | Lux Aeterna – Clint Mansell | Requiem for a Dream – Clint Mansell | [Requiem for a Dream / OST](https://www.deezer.com/track/5416678) |  |
| fsm-04 | Duel of the Fates – John Williams ✓ | Star Wars – John Williams | [Star Wars: La Menace Fantôme (Bande Originale du Film)](https://www.deezer.com/track/493896712) | **bonne réponse** ; épisode I, La Menace fantôme |
| fsm-04 | Can You Hear The Music – Ludwig Goransson | Oppenheimer – Ludwig Goransson | [Oppenheimer (Original Motion Picture Soundtrack)](https://www.deezer.com/track/2364462315) |  |
| fsm-04 | | *Réponse libre : « Star Wars »* ; aussi acceptés : « La Guerre des étoiles », « La Menace fantôme », « Star Wars : La Menace fantôme », « Star Wars, épisode I » ; le titre du morceau « Duel of the Fates » | | épisodes en alias (point 4) |
| fsm-05 | Bathroom Dance – Hildur Guðnadóttir | Joker – Hildur Guðnadóttir | [Joker (Original Motion Picture Soundtrack)](https://www.deezer.com/track/767121772) |  |
| fsm-05 | One Summer's Day – Joe Hisaishi | Le Voyage de Chihiro – Joe Hisaishi | [Dream Songs: The Essential Joe Hisaishi](https://www.deezer.com/track/879780582) | compilation de Joe Hisaishi : thème du Voyage de Chihiro |
| fsm-05 | This is Halloween – Danny Elfman ✓ | L'Étrange Noël de monsieur Jack – Danny Elfman | [Nightmare Before Christmas Special Edition](https://www.deezer.com/track/1762460387) | **bonne réponse** |
| fsm-05 | St Elmo's Fire – John Parr | St. Elmo's Fire – John Parr | [Letter to America](https://www.deezer.com/track/22930171) | album de John Parr : chanson écrite pour le film (1985), même titre en France |
| fsm-05 | | *Réponse libre : « L'Étrange Noël de monsieur Jack »* ; aussi acceptés : « The Nightmare Before Christmas », « Nightmare Before Christmas » ; le titre du morceau « This is Halloween » | |  |
| fsm-06 | Chase – Giorgio Moroder | Midnight Express – Giorgio Moroder | [Midnight Express (Original Motion Picture Soundtrack)](https://www.deezer.com/track/2446608) |  |
| fsm-06 | Chariots of Fire – Vangelis ✓ | Les Chariots de feu – Vangelis | [Chariots Of Fire - The Play](https://www.deezer.com/track/41319291) | **bonne réponse** |
| fsm-06 | Glory of Love – Peter Cetera | Karaté Kid 2 – Peter Cetera | [Solitude / Solitaire](https://www.deezer.com/track/2627636) | album de Peter Cetera : chanson écrite pour Karaté Kid, le moment de vérité II (1986) |
| fsm-06 | We Don't Need Another Hero (Thunderdome) – Tina Turner | Mad Max 3 – Tina Turner | [Private Dancer (30th Anniversary Issue)](https://www.deezer.com/track/102271990) | album de Tina Turner : chanson écrite pour Mad Max : Au-delà du dôme du tonnerre (1985) |
| fsm-06 | | *Réponse libre : « Les Chariots de feu »* ; aussi acceptés : « Chariots of Fire » ; le titre du morceau « Chariots of Fire » | |  |
| fsm-07 | The Heat Is On – Glenn Frey ✓ | Le Flic de Beverly Hills – Glenn Frey | [Classic Glenn Frey - The Universal Masters Collection](https://www.deezer.com/track/2233196) | **bonne réponse** ; compilation Deezer : chanson écrite pour le film (alias déjà dans le contenu) |
| fsm-07 | Now We Are Free – Lisa Gerrard | Gladiator – Lisa Gerrard | [Gladiator - Music From The Motion Picture](https://www.deezer.com/track/3055975) |  |
| fsm-07 | Flashdance...What a Feeling – Irene Cara | Flashdance – Irene Cara | [What a Feelin'](https://www.deezer.com/track/62419007) | album d’Irene Cara : chanson-titre du film |
| fsm-07 | ~~Maniac – Michael Sembello~~ | **Titanic – Céline Dion** (morceau : My Heart Will Go On) | [My Love Essential Collection](https://www.deezer.com/track/14552280) | **remplace « Maniac – Michael Sembello » : Flashdance deux fois dans la question** |
| fsm-07 | | *Réponse libre : « Le Flic de Beverly Hills »* ; aussi acceptés : « Beverly Hills Cop » ; le titre du morceau « The Heat Is On » | |  |
| fsm-08 | Das Boot – Klaus Doldinger | Das Boot – Klaus Doldinger | [O.S.T. Das Boot](https://www.deezer.com/track/698764) | titre français : Le Bateau ; le titre allemand est le plus connu |
| fsm-08 | Never Ending Story – Limahl ✓ | L'Histoire sans fin – Limahl | [The Very Best Of Kajagoogoo](https://www.deezer.com/track/3518231) | **bonne réponse** ; best-of de Kajagoogoo (alias déjà dans le contenu) |
| fsm-08 | Fly – Ludovico Einaudi | Intouchables – Ludovico Einaudi | [Cinema](https://www.deezer.com/track/1386411742) | album « Cinema » de Ludovico Einaudi : morceau repris par le film, pas composé pour lui |
| fsm-08 | ~~Stranger Things – Kyle Dixon & Michael Stein~~ | **Robin des Bois, prince des voleurs – Bryan Adams** (morceau : (Everything I Do) I Do It For You) | [Waking Up The Neighbours](https://www.deezer.com/track/1182159) | **remplace « Stranger Things – Kyle Dixon & Michael Stein » : Never Ending Story est dans la saison 3 de Stranger Things : la proposition pourrait être vraie** |
| fsm-08 | | *Réponse libre : « L'Histoire sans fin »* ; aussi acceptés : « The NeverEnding Story » ; le titre du morceau « Never Ending Story » | |  |
| fsm-09 | Tubular Bells – Mike Oldfield | L'Exorciste – Mike Oldfield | [Tubular Bells](https://www.deezer.com/track/99930576) | album de Mike Oldfield : morceau repris par le film, pas composé pour lui |
| fsm-09 | The Pink Panther Theme – Henry Mancini | La Panthère rose – Henry Mancini | [Revenge Of The Pink Panther (Original Motion Picture Soundtrack)](https://www.deezer.com/track/3197062) |  |
| fsm-09 | Don't You (Forget About Me) – Simple Minds | The Breakfast Club – Simple Minds | [Driving](https://www.deezer.com/track/3158150) | album de Simple Minds : chanson écrite pour le film |
| fsm-09 | Dare – Stan Bush ✓ | Transformers, le film – Stan Bush | [Transformers The Movie](https://www.deezer.com/track/13207750) | **bonne réponse** ; film d’animation de 1986 (alias déjà dans le contenu) |
| fsm-09 | | *Réponse libre : « Transformers, le film »* ; aussi acceptés : « Transformers », « Transformers: The Movie » ; le titre du morceau « Dare » | |  |
| fsm-10 | May It Be – Enya | Le Seigneur des anneaux – Enya | [The Very Best of Enya (Deluxe Edition)](https://www.deezer.com/track/903448482) | best-of d’Enya : chanson écrite pour La Communauté de l’anneau |
| fsm-10 | Crockett's Theme – Jan Hammer ✓ | Deux flics à Miami – Jan Hammer | [Music For Eighties](https://www.deezer.com/track/907805) | **bonne réponse** ; compilation Deezer (alias déjà dans le contenu) |
| fsm-10 | Mia & Sebastian’s Theme – Justin Hurwitz | La La Land – Justin Hurwitz | [La La Land (Original Motion Picture Soundtrack)](https://www.deezer.com/track/137727915) |  |
| fsm-10 | Halloween Theme – John Carpenter | Halloween – John Carpenter | [Halloween (Original 2018 Motion Picture Soundtrack)](https://www.deezer.com/track/555263792) |  |
| fsm-10 | | *Réponse libre : « Deux flics à Miami »* ; aussi acceptés : « Miami Vice » ; le titre du morceau « Crockett's Theme » | |  |

## Musiques de films et séries (`musiques-films-series-facile`)

Énoncé proposé pour toutes les questions : **« De quel film ou de quelle série ? »** (aujourd’hui « Quel est ce titre ? » ou « Quel artiste ? »).

| Question | Proposition actuelle | Proposition proposée | Source (album Deezer) | Remarque |
|---|---|---|---|---|
| bof-01 | Concerning Hobbits – Howard Shore | Le Seigneur des anneaux – Howard Shore | [The Lord of the Rings: The Fellowship of the Ring (Original Motion Picture Soundtrack)](https://www.deezer.com/track/14628816) | La Communauté de l’anneau |
| bof-01 | The Avengers – Alan Silvestri | Avengers – Alan Silvestri | [The Avengers (Original Motion Picture Soundtrack)](https://www.deezer.com/track/17840804) |  |
| bof-01 | Time – Hans Zimmer | Inception – Hans Zimmer | [Inception (Music from the Motion Picture)](https://www.deezer.com/track/6524423) |  |
| bof-01 | Star Wars: Main Title – John Williams ✓ | Star Wars – John Williams | [The Star Wars Trilogy (Return of the Jedi / The Empire Strikes Back / Star Wars)](https://www.deezer.com/track/119874636) | **bonne réponse** |
| bof-01 | | *Réponse libre : « Star Wars »* ; aussi acceptés : « La Guerre des étoiles », « Un nouvel espoir », « Star Wars : Un nouvel espoir », « Star Wars, épisode IV » ; le titre du morceau « Star Wars: Main Title » | | épisodes en alias (point 4) |
| bof-02 | He's a Pirate – Klaus Badelt ✓ | Pirates des Caraïbes – Klaus Badelt | [Pirates Of The Caribbean Original Soundtrack](https://www.deezer.com/track/3117931) | **bonne réponse** |
| bof-02 | The Hanging Tree – James Newton Howard | Hunger Games – James Newton Howard | [The Hunger Games: Mockingjay Pt. 1 (Original Motion Picture Score)](https://www.deezer.com/track/90379179) | La Révolte, 1re partie |
| bof-02 | Mad World – Michael Andrews | Donnie Darko – Michael Andrews | [Donnie Darko (Original Motion Picture Soundtrack)](https://www.deezer.com/track/83151634) | reprise de Tears for Fears enregistrée pour le film |
| bof-02 | Fly – Ludovico Einaudi | Intouchables – Ludovico Einaudi | [Cinema](https://www.deezer.com/track/1386411742) | album « Cinema » de Ludovico Einaudi : morceau repris par le film, pas composé pour lui |
| bof-02 | | *Réponse libre : « Pirates des Caraïbes »* ; aussi acceptés : « Pirates of the Caribbean », « Pirates des Caraïbes : La Malédiction du Black Pearl », « La Malédiction du Black Pearl » ; le titre du morceau « He's a Pirate » | | épisodes en alias (point 4) |
| bof-03 | Tubular Bells – Mike Oldfield | L'Exorciste – Mike Oldfield | [Tubular Bells](https://www.deezer.com/track/99930576) | album de Mike Oldfield : morceau repris par le film, pas composé pour lui |
| bof-03 | Conquest of Paradise – Vangelis | 1492 : Christophe Colomb – Vangelis | [Yoga en las Calles](https://www.deezer.com/track/101078874) | compilation Deezer : morceau composé pour le film |
| bof-03 | Game of Thrones – Ramin Djawadi ✓ | Game of Thrones – Ramin Djawadi | [Game Of Thrones (Music From The HBO Series)](https://www.deezer.com/track/117729466) | **bonne réponse** |
| bof-03 | The Pink Panther Theme – Henry Mancini | La Panthère rose – Henry Mancini | [Revenge Of The Pink Panther (Original Motion Picture Soundtrack)](https://www.deezer.com/track/3197062) |  |
| bof-03 | | *Réponse libre : « Game of Thrones »* ; aussi acceptés : « Le Trône de fer » ; le titre du morceau « Game of Thrones » | |  |
| bof-04 | Miami Vice Theme – Jan Hammer | Deux flics à Miami – Jan Hammer | ['80s Pop #1's](https://www.deezer.com/track/906590) | compilation Deezer : générique de la série |
| bof-04 | Mission: Impossible – Lalo Schifrin ✓ | Mission impossible – Lalo Schifrin | [Mission: Impossible And Other Thrilling Themes](https://www.deezer.com/track/876476) | **bonne réponse** ; album de thèmes de Lalo Schifrin : générique de la série, repris par les films |
| bof-04 | Axel F – Harold Faltermeyer | Le Flic de Beverly Hills – Harold Faltermeyer | [Beverly Hills Cop (Music From The Motion Picture Soundtrack)](https://www.deezer.com/track/80538212) |  |
| bof-04 | Don't You (Forget About Me) – Simple Minds | The Breakfast Club – Simple Minds | [Driving](https://www.deezer.com/track/3158150) | album de Simple Minds : chanson écrite pour le film |
| bof-04 | | *Réponse libre : « Mission impossible »* ; le titre du morceau « Mission: Impossible » | |  |
| bof-05 | May It Be – Enya | Le Seigneur des anneaux – Enya | [The Very Best of Enya (Deluxe Edition)](https://www.deezer.com/track/903448482) | best-of d’Enya : chanson écrite pour La Communauté de l’anneau |
| bof-05 | Mia & Sebastian’s Theme – Justin Hurwitz | La La Land – Justin Hurwitz | [La La Land (Original Motion Picture Soundtrack)](https://www.deezer.com/track/137727915) |  |
| bof-05 | James Bond Theme – Monty Norman ✓ | James Bond – Monty Norman | [Dr. No (Original Soundtrack) [1962]](https://www.deezer.com/track/75672738) | **bonne réponse** |
| bof-05 | Men In Black – Will Smith | Men in Black – Will Smith | [Greatest Hits](https://www.deezer.com/track/626417) | best-of de Will Smith : chanson écrite pour le film |
| bof-05 | | *Réponse libre : « James Bond »* ; aussi acceptés : « 007 », « James Bond 007 contre Dr No », « Dr No » ; le titre du morceau « James Bond Theme » | | épisodes en alias (point 4) |
| bof-06 | Stuck In The Middle With You – Stealers Wheel | Reservoir Dogs – Stealers Wheel | [Stealers Wheel](https://www.deezer.com/track/1577612) | album de Stealers Wheel (1972) : chanson reprise par le film, pas écrite pour lui |
| bof-06 | Stranger Things – Kyle Dixon & Michael Stein | Stranger Things – Kyle Dixon & Michael Stein | [Stranger Things, Vol. 1 (A Netflix Original Series Soundtrack)](https://www.deezer.com/track/130871168) |  |
| bof-06 | All Star – Smash Mouth | Shrek – Smash Mouth | [All Star Smash Hits](https://www.deezer.com/track/917717) | compilation de Smash Mouth : chanson reprise par le film, pas écrite pour lui |
| bof-06 | Gonna Fly Now – Bill Conti ✓ | Rocky – Bill Conti | [Rocky (Original Motion Picture Score)](https://www.deezer.com/track/99127208) | **bonne réponse** |
| bof-06 | | *Réponse libre : « Rocky »* ; le titre du morceau « Gonna Fly Now » | |  |
| bof-07 | Ghostbusters – Ray Parker Jr. ✓ | SOS Fantômes – Ray Parker Jr. | [Arista Heritage Series: Ray Parker](https://www.deezer.com/track/969252) | **bonne réponse** ; compilation de Ray Parker Jr. : chanson écrite pour le film |
| bof-07 | Young And Beautiful – Lana Del Rey | Gatsby le Magnifique – Lana Del Rey | [Young And Beautiful](https://www.deezer.com/track/66660698) | single de Lana Del Rey : chanson écrite pour le film (2013) |
| bof-07 | Take My Breath Away – Berlin | Top Gun – Berlin | [Top Gun - Motion Picture Soundtrack (Special Expanded Edition)](https://www.deezer.com/track/7675055) |  |
| bof-07 | Halloween Theme – John Carpenter | Halloween – John Carpenter | [Halloween (Original 2018 Motion Picture Soundtrack)](https://www.deezer.com/track/555263792) |  |
| bof-07 | | *Réponse libre : « SOS Fantômes »* ; aussi acceptés : « Ghostbusters » ; le titre du morceau « Ghostbusters » | |  |
| bof-08 | Je Suis Ton Ami – CharlElie Couture | Toy Story – CharlElie Couture | [Toy Story Music Mania](https://www.deezer.com/track/6493927) | Pixar ; compilation Deezer « Toy Story Music Mania » |
| bof-08 | ~~Alabina – Alabina~~ | **Out of Africa – John Barry** (morceau : Main Title (I Had A Farm In Africa)) | [Out Of Africa (Music From The Motion Picture Soundtrack)](https://www.deezer.com/track/60725001) | **remplace « Alabina – Alabina » : Alabina n’a pas d’œuvre** |
| bof-08 | Chi Mai – Ennio Morricone | Le Professionnel – Ennio Morricone | [Best of Ennio Morricone](https://www.deezer.com/track/1815387917) | best-of d’Ennio Morricone : composé en 1971, rendu célèbre par Le Professionnel (1981) |
| bof-08 | Comptine d'un autre été, l'après-midi – Yann Tiersen ✓ | Le Fabuleux Destin d'Amélie Poulain – Yann Tiersen | [Le Fabuleux destin d'Amélie Poulain (Bande originale du film)](https://www.deezer.com/track/1412033732) | **bonne réponse** |
| bof-08 | | *Réponse libre : « Le Fabuleux Destin d'Amélie Poulain »* ; aussi acceptés : « Amélie Poulain », « Amélie » ; le titre du morceau « Comptine d'un autre été, l'après-midi » ou « Comptine d'un autre été » | |  |
| bof-09 | Le grand blond – Vladimir Cosma | Le Grand Blond avec une chaussure noire – Vladimir Cosma | [Le grand blond avec une chaussure noire (Bande originale du film d'Yves Robert)](https://www.deezer.com/track/93114768) |  |
| bof-09 | Vois sur ton chemin – Bruno Coulais ✓ | Les Choristes – Bruno Coulais | [Les Choristes (Bande originale du film)](https://www.deezer.com/track/2170355777) | **bonne réponse** |
| bof-09 | Un Homme Et Une Femme – Francis Lai | Un homme et une femme – Francis Lai | [Un homme et une femme (Thème du film)](https://www.deezer.com/track/2649482162) |  |
| bof-09 | L'histoire de la vie – Debbie Davis | Le Roi Lion – Debbie Davis | [The Lion King: Special Edition Original Soundtrack (French Version)](https://www.deezer.com/track/3117858) |  |
| bof-09 | | *Réponse libre : « Les Choristes »* ; le titre du morceau « Vois sur ton chemin » | |  |
| bof-10 | Love Theme From "The Godfather" – Nino Rota ✓ | Le Parrain – Nino Rota | [The Godfather (Music From The Original Motion Picture Soundtrack)](https://www.deezer.com/track/3040782) | **bonne réponse** |
| bof-10 | Night Fever – Bee Gees | La Fièvre du samedi soir – Bee Gees | [The Ultimate Bee Gees](https://www.deezer.com/track/139138751) | best-of des Bee Gees : chanson écrite pour le film |
| bof-10 | Bang Bang – Nancy Sinatra | Kill Bill – Nancy Sinatra | [Start Walkin' 1965-1976](https://www.deezer.com/track/1110233612) | compilation de Nancy Sinatra (1966) : chanson reprise par le film, pas écrite pour lui |
| bof-10 | Footloose – Kenny Loggins | Footloose – Kenny Loggins | [Footloose (15th Anniversary Collectors' Edition)](https://www.deezer.com/track/848090) |  |
| bof-10 | | *Réponse libre : « Le Parrain »* ; aussi acceptés : « The Godfather » ; le titre du morceau « Love Theme From "The Godfather" » ou « Parle plus bas » | |  |

## Appliqué le 9 novembre 2026

- 4 fichiers de `content/quizzes/blind-test/` réécrits d’après ce tableau ; artiste de dsm-10 affiché « Marcel Boungou »
  (`music.displayArtist`, Deezer garde « MARCEL BOUNGOU ») ; aucun autre artiste de ces 4 blind tests en majuscules.
- `npm run music:decoys` : 9 morceaux nouveaux recherchés, tous trouvés (mêmes identifiants Deezer que ce tableau).
- Blind tests refigés (`freeze.mjs`), puis `npm run build` sans erreur.
- Réponse libre : un nombre différent n’est plus jamais une faute de frappe (`shared/answerMatching.ts`). Avant,
  « La Reine des Neiges 2 » était accepté pour « La Reine des Neiges » (2 fautes tolérées dès 10 lettres). Test
  `tests/unit/blindTestWorks.test.ts` : dsm-10 (« Le Roi Lion » refusé), dsn-01 (« La Reine des Neiges 2 » refusé),
  fsm-09 (« Transformers » accepté). Effet dans l’app à partir du prochain build (c’est l’hôte qui corrige).
