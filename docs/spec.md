# [Quiz'In] — Spécification du MVP

Version 0.9 — 5 octobre 2026
Statut : brouillon à valider. Les points marqués **[À VALIDER]** sont des propositions à confirmer ; la section 12 les regroupe.

---

## 1. Vision

**Problème.** Organiser un quiz à la maison est compliqué : il faut trouver les questions, un moyen de les afficher, un moyen de répondre. Quand on joue à voix haute devant la TV, ceux qui parlent fort dominent et les plus discrets s'effacent.

**Solution.** Une application tout-en-un : l'hôte choisit un quiz dans l'app et l'affiche sur la TV ; chaque joueur répond en silence sur son téléphone ; les réponses sont révélées en même temps pour tout le monde.

**Cible.** Les familles et les groupes d'amis, en soirée à la maison.

**Promesses au joueur.**
- **Simple** : rejoindre une partie en moins d'une minute, sans compte ni installation.
- **Équitable** : tout le monde répond en même temps, sans se couvrir la voix.
- **Fun** : animations, classement, ambiance de soirée.

**Vision long terme.** Trois types de jeu : quiz, blind test, « N'oubliez pas les paroles ». **Le MVP ne contient que le quiz.**

---

## 2. Périmètre du MVP

### 2.1 Plateformes du MVP
- **App de l'hôte** : Android (Expo / React Native).
- **Joueurs** : navigateur web (Android, iPhone, ordinateur). Aucune installation requise.
- **Écran TV** : Google Cast (Chromecast ou TV avec Chromecast intégré).
- **iOS** : une app hôte iOS est hors MVP (build iOS = Mac ou service de build cloud, plus un compte Apple Developer payant). Les joueurs sur iPhone participent via le navigateur dès le MVP. **[À VALIDER]**

### 2.2 Fonctionnalités par priorité

| Priorité | Fonctionnalité |
|---|---|
| **P0** (indispensable) | Catalogue de quiz avec filtres thème et difficulté |
| | Partie de 10 questions |
| | Deux modes de réponse : **Réponse libre** et **Choix multiples** (4 choix) |
| | Option **Rapidité** |
| | Affichage sur TV via Cast, avec lobby (QR code + code de salle) |
| | Rejoindre par QR code ou code, pseudo + avatar prédéfini |
| | L'hôte joue aussi en tant que joueur |
| | Validation automatique des réponses libres |
| | Classement après chaque question (sauf la dernière) et classement final |
| | Reconnexion d'un joueur en cours de partie |
| **P1** (si le temps le permet) | Option **Contrôle** : l'hôte valide les réponses libres avant la révélation (**livrée**, section 5.2) |
| | Animations TV enrichies, sons |
| | Exclure un joueur depuis l'app hôte |
| **P2** (après le MVP) | Option **Groupe** (équipes) (**livrée**, section 6.4) |
| | Mini-jeu **Bluff** (fausses réponses inventées par les joueurs, section 16 ; en cours) |
| | App hôte iOS, redirection QR vers l'app joueur |
| | Blind test, « N'oubliez pas les paroles » |
| | Quiz créés par l'hôte, paiement, abonnement |

---

## 3. Rôles

| Rôle | Appareil | Ce qu'il fait |
|---|---|---|
| **Hôte** | App Android | Choisit le quiz et les options, lance l'affichage sur la TV, administre la partie (lancer, passer, pause, terminer), et joue comme les autres. |
| **Joueur** | Navigateur (ou app, plus tard) | Rejoint en scannant le QR code ou avec le code, choisit pseudo et avatar, répond aux questions. |
| **Écran TV** | Chromecast / TV | Affichage uniquement : lobby, questions, révélations, classements. Aucune interaction. |
| **Serveur** | Firebase | Garde l'état de la partie et synchronise tous les écrans en temps réel. |

---

## 4. Parcours

**Une fonction par écran** (tous modes, Groupe ou non) : l'écran Question sert à lire et répondre ; l'écran Réponse dit si c'est juste ou faux et combien de points on gagne ; l'écran Classement est le **seul** endroit où l'on parle de rang (maquette R).

### 4.1 Hôte
1. Ouvre l'app et arrive sur le **catalogue** de quiz (maquette « S2 ») : « QUIZ'IN » et une recherche par titre ; un sélecteur de type de jeu (« Quiz », et « Blind test » quand l'interrupteur `config/blindTestEnabled` est ouvert, sinon visible, marqué « bientôt », non cliquable) ; des puces de thème (« Tout » puis un thème par thème présent) qui filtrent les rangées ; des rangées d'affiches qui défilent horizontalement : « Top 10 cette semaine » (ordre choisi à la main, gros chiffres), « Nouveautés », « Faciles, pour tout le monde », « Pour les experts ». Une rangée vide n'est pas affichée. Les affiches portent la couleur du quiz et son titre, sans emoji.
2. Ouvre la **fiche d'un quiz** : grande affiche, titre, « N questions · environ X min · jusqu'à 20 joueurs » (durée estimée d'après les réglages choisis, au rythme du mode Automatique dans les deux modes, section 6.1), pastilles (difficulté, public, type de jeu), description, et le bouton **« Choisir ce quiz »**, visible sans défiler. Ce bouton crée la partie avec les réglages par défaut (Choix multiples, Rapidité, Pas à pas) et ouvre le salon.
3. **Réglages de la partie** (facultatif, maquette R2) : sous « Choisir ce quiz », une carte « Réglages de la partie » (bordure cyan, résumé « Choix multiples · Rapidité activée » ou « … · sans Rapidité », suivi de « · Contrôle », « · Automatique » et « · Suspense » s'ils sont activés) ouvre une feuille de **tuiles à toucher** : active en jaune, inactive en sombre, « bientôt » grisée et non sélectionnable. « Terminé », un appui à côté ou le bouton retour la ferment.
   - **Mode de réponse** : *Choix multiples* (4 propositions) ou *Réponse libre* (les joueurs écrivent leur réponse, section 6.3).
   - **Options** : Rapidité, Contrôle (« Tu valides les réponses », Réponse libre seulement, section 5.2). Pas de Groupe sur la fiche (retour du test du build preview) : les équipes se décident au salon, avec les joueurs connectés (section 6.4).
   - **Rythme** : *Automatique* (« Les questions s'enchaînent seules » ; sans elle, la partie est en Pas à pas, le mode par défaut) et *Suspense* (« Classement à la fin »), désactivés par défaut, combinables entre eux et avec toutes les options (section 5.1).
   - **Règles de compatibilité** : Contrôle n'est disponible qu'en Réponse libre. En Choix multiples, au maximum deux options sont actives ; en Réponse libre, les trois peuvent l'être.
4. Arrive dans le **salon** (maquette L) : titre et méta du quiz, liste des joueurs (avatar, pseudo, étiquette HÔTE) et **« Lancer la partie »** toujours visible en bas : seule la liste défile.
   - **TV pas encore connectée** : carte « Code de la partie », bouton **« Afficher sur la TV »** (icône Cast ; il choisit sa TV dans la liste Cast) et lien discret **« Je n'ai pas de TV »**. Le lien des joueurs et le QR code ne sont **pas** affichés par défaut : « Je n'ai pas de TV » ouvre le bloc **« Rejoindre sans TV »** (QR code et lien `quizin-play.web.app/join/CODE`, « Copier le lien », « Partager », « Masquer », et le lien de l'écran pour le plan B, section 6.6), replié à chaque ouverture du salon.
   - **TV connectée** : tout cela se réduit à une barre « TV connectée · Code de la partie : XXXX » avec « Détails » ; un appui déplie le QR code, le lien, « Copier le lien » et « Partager » (« Masquer » les replie). L'icône Cast reste dans la barre pour changer de TV ou la déconnecter.
   - **Réglages** : une ligne « Réglages · manches · équipes » ouvre une feuille : nombre de manches (Gribouille) et « Jouer en équipes ». Cette option n'apparaît qu'à partir de 4 joueurs **connectés** (l'hôte compte seulement s'il joue) ; activée, elle reste affichée pour pouvoir la couper. Sans rien à proposer, la ligne est masquée.
   - **Groupe** : les équipes tiennent sur une ligne (« Équipes · Au hasard · 3 équipes · tirage au lancement › », ou « équipes prêtes », « à compléter »), qui ouvre la page « Équipes » (section 6.4).
5. La TV affiche le **lobby** : QR code, code de salle, joueurs qui arrivent.
6. Tant qu'il n'est pas inscrit, l'hôte voit une carte « Tu n'es pas dans la partie » avec **« Je joue aussi »**, qui ouvre le même formulaire que celui des joueurs (pseudo et avatar) ; ensuite, un lien « Modifier » sur sa ligne. S'il ne s'inscrit pas, il peut quand même lancer la partie avec au moins 2 joueurs connectés.
7. Quand tout le monde est là, il appuie sur **« Lancer la partie »** (minimum 2 joueurs, hôte compris ; en Groupe, conditions de la section 6.4). Ce qui manque est écrit au-dessus du bouton, sauf le nombre de joueurs : le bouton grisé suffit (retour du test du build preview).
8. Pendant la partie, il joue et dispose de boutons admin : **Passer** (avance à l'étape suivante), **Pause**, **Terminer**. En Pas à pas, un gros bouton jaune en bas de l'écran fait avancer la partie ; il est nommé d'après sa destination (section 5.1). Avec Contrôle, après chaque question, il valide les réponses (section 5.2).
9. À la fin : classement final, puis **Changer de jeu** (le même jeu ou un autre, sans nouveau salon : mêmes joueurs, même code, même QR) ou **Quitter**. Plus de bouton « Rejouer » (octobre 2026) : choisir le même jeu le relance.
10. **« Déjà fait » et « Joué »** (repères du catalogue, compteurs « N joués », « Cacher ceux déjà faits ») : un quiz choisi seul dont l'hôte a **terminé** une partie sur ce téléphone, c'est-à-dire vu la révélation de la dernière question puis l'écran de fin (même règle que les badges, section 20). Une partie abandonnée, ou arrêtée par « Terminer » avant la dernière révélation, ne compte pas. Les parties par thèmes et les mélanges ne marquent aucun quiz. Les questions jouées (tirages suivants) restent marquées dès le lancement.

### 4.2 Joueur
1. Scanne le **QR code** affiché sur la TV (ou ouvre l'adresse et saisit le code de salle).
2. Une **page web** s'ouvre, sans installation. Il saisit un **pseudo** (2 à 12 caractères) et choisit un **avatar** dans une liste prédéfinie.
3. Il attend dans le lobby et voit les autres arriver. Tant que la partie n'est pas lancée, il peut modifier son pseudo et son avatar (mêmes règles qu'à l'inscription). En Groupe : « Choisis ton équipe » en mode « Ils choisissent », sinon l'équipe où l'hôte l'a placé (ou « L'hôte forme les équipes… »).
4. À chaque **question**, son téléphone affiche le compte à rebours et :
   - en *Réponse libre* (maquette S1) : l'énoncé, un champ de saisie (deux, « Titre » et « Artiste », pour un blind test qui demande les deux ; un seul champ rempli suffit), un compteur de caractères (60 au plus), correction et majuscule automatiques désactivées, et « Valider » (la touche Entrée aussi) ;
   - en *Choix multiples* : les 4 propositions, en texte lisible, sous forme de gros boutons.
5. Une fois validée, la réponse est **définitive**. Le téléphone affiche « Réponse envoyée », avec le rappel du choix ou de la réponse tapée (gardée sur l'appareil, même après un rechargement de la page). Avec Contrôle, il affiche ensuite « L'hôte valide les réponses… ».
6. À la **révélation** (écran Réponse, maquette R1), il voit seulement si sa réponse est juste, la bonne réponse, les points gagnés et le bonus de rapidité ; **aucun rang** (ni le sien, ni celui de son équipe). En Groupe, la pastille de son équipe reste en haut. En Réponse libre (maquette S2) : ✓, ½ (blind test « les deux » à moitié juste) ou ✗, la bonne réponse, ce qu'il a écrit s'il s'est trompé, et pour « les deux » le détail titre et artiste avec les points de chaque partie.
7. Au **classement** (entre deux questions, absent en Suspense) : le classement des joueurs ; en Groupe (maquette R2), le classement des équipes avec leur moyenne, la phrase « Le score d'une équipe est la moyenne des points de ses joueurs. » (uniquement sur cet écran) et « Toi · Dans ton équipe 1er sur 2 ».
8. À la fin, il voit le classement final. En Groupe : la place de son équipe (« Votre équipe gagne ! »), le classement des équipes, sa carte (rang, points, « Meilleur joueur de ton équipe » s'il l'est), puis sur demande le classement des joueurs.

**Écrans du téléphone (novembre 2026, app et site des joueurs).** « Bonne réponse » animé (« pop », points qui montent, halo, rayons, éclat, étoiles) ; mauvaise réponse sobre (petit tremblement, apparition douce) ; tout est coupé avec « réduire les animations » ; les boutons sont actifs dès le premier instant. Classement après chaque question, version C : carte « Ta place » (rang, total, mouvement, écart au 1er ou avance sur le 2e, égalité), puis le top 5 (tout le monde à 5 joueurs ou moins ; « et N autres » ; ta ligne après « … » si tu es hors du top 5), mêmes rangs, mouvements et couleurs que la TV. Ni podium (fin de partie seulement), ni onglets, ni texte d'attente. Sans défilement : les lignes rétrécissent. Groupe : classement des équipes inchangé.

### 4.3 Écran TV (séquence des écrans)

Confettis de « La bonne réponse » : une chute de 18 petits confettis sur toute la largeur, au-dessus de la mise en page (derrière, les cartes les cachent : elles couvrent toute la largeur), à 75 % d'opacité, 2,2 à 2,6 s chacun, moins de 4 s en tout ; aucun en mode allégé ni avec « réduire les animations ». Rien au classement.
1. **Lobby** : QR code, code, avatars et pseudos des joueurs connectés ; en Groupe, une colonne par équipe. Après un tirage au sort de l'hôte, écran « Tirage des équipes » : les joueurs arrivent un à un dans leur équipe (toutes les 0,315 s, plus vite quand ils sont nombreux : toutes les arrivées en 4,2 s au plus), un tic par joueur, le gong quand le dernier est posé, puis les équipes complètes restent 2,1 s (`shared/teamDraw.ts`). L'hôte ne peut valider les équipes qu'après le gong (« Tirage en cours… »).
2. **Démarrage** : compte à rebours 3-2-1.
3. **Question** : énoncé, difficulté, propositions (en Choix multiples) ou, en Réponse libre, un grand cadre « Écrivez votre réponse sur votre téléphone » (« le titre », « l'artiste », « le titre et l'artiste » pour un blind test) à la place des propositions, compte à rebours, indicateur discret de réponses reçues (avatars qui s'illuminent, sans montrer les réponses ; triés par rang, ou par pseudo en Suspense pour ne rien laisser deviner du classement ; regroupés par équipe en Groupe).
4. **Révélation** (« La bonne réponse », maquettes Quiz, Blind test, Bluff de novembre 2026) : aucun rang ; grille 2 × 2 aux mêmes places qu'à la question (jamais 4 lignes empilées), nombre de joueurs et jauge par proposition (part de ceux qui ont répondu), bonne réponse en cyan, explication si elle existe. Blind test : titre et artiste, mention de la source. Bluff : les propositions se retournent d'abord une à une, puis la même grille, avec « Bluff de X », « Leurre » ou « La vraie réponse » et, dans l'encadré, qui a piégé combien de joueurs ; plus de 4 choix : autant de rangées que nécessaire. En Réponse libre, la bonne réponse et les réponses des joueurs regroupées (8 groupes au plus, filtrées, section 6.3).
5. **Validation** *(option Contrôle)* : l'énoncé reste affiché, avec « L'hôte valide les réponses… » et le nombre de réponses reçues ; aucun texte de joueur avant la révélation.
6. **Classement** (maquette « 1er avec une couronne ») après chaque question (absent en Suspense) : le 1er sur sa carte, couronné, avec son total sans gain de points et « reste en tête », « passe en tête », « à égalité en tête » ou « en tête » (premier classement) ; 2e à 5e sur une barre proportionnelle aux points (le 1er vaut 100 %), avec leur mouvement depuis la question précédente (recalculé : score moins points de la dernière question, rien de plus dans la base ; pas de mouvement au premier classement) ; au-delà de 5 joueurs, « et N autres ». En Groupe, classement des équipes (maquette G3) : rang, pastille, barre proportionnelle au score, moyenne (« pts de moyenne »), meilleur joueur de l'équipe, et la phrase sur la moyenne.
7. **Fin** : podium et classement complet. En Groupe : podium des équipes, puis les meilleurs joueurs de la partie.
8. **États spéciaux** : pause, « l'hôte se reconnecte… », partie terminée.

Entre deux questions, des onglets d'étapes (Révélation, Classement, Question suivante ; sans Classement en Suspense) indiquent où en est la partie sur les téléphones, avec le temps restant ou, en Pas à pas, « En attente de l'hôte pour la suite… ». TV : pas d'onglets ; le temps restant (« Prochaine question dans N s ») ou, en Pas à pas, après 20 s sans action de l'hôte (`HOST_WAIT_BANNER_DELAY_MS`), un bandeau en bas de l'écran : « L'hôte doit passer à la suite depuis son téléphone ».

---

## 5. États d'une partie et transitions

| État | Sortie déclenchée par | Condition |
|---|---|---|
| **LOBBY** | Hôte (bouton « Lancer ») | Au moins 2 joueurs ; en Groupe, conditions de la section 6.4 |
| **STARTING** (3 s) | Automatique | Fin du compte à rebours. Avant la première question, et en Pas à pas avant chaque question suivante, après l'action de l'hôte (section 5.1) |
| **QUESTION** | Automatique | Fin du chrono, **ou** tous les joueurs connectés ont répondu (délai de 2 s). L'hôte peut aussi forcer « Passer ». Avec Contrôle, passage à VALIDATION, sinon à REVEAL. En Bluff, QUESTION est l'écriture des fausses réponses (60 s, terminée quand chaque joueur connecté a une proposition acceptée ou n'a plus d'essai) et mène à VOTE |
| **REVEAL** (6 s) | Automatique | Fin du délai. L'hôte peut avancer plus tôt. Après la dernière question, passage direct à END (pas de classement intermédiaire : il ferait doublon avec le classement final). En Suspense, passage direct à QUESTION (en Pas à pas : STARTING, puis QUESTION), ou à END après la dernière question |
| **VOTE** (Bluff seulement, sans minuteur) | Automatique | Tous les joueurs connectés ont voté (délai de 2 s), **ou** l'hôte appuie sur « Clore le vote » (confirmation s'il manque des votes). Toujours suivi de REVEAL (section 16) |
| **VALIDATION** (Réponse libre avec Contrôle, sans échéance) | Hôte (« Valider les réponses », ou « Passer » avec les coches actuelles) | Toujours suivie de REVEAL (section 5.2) |
| **SCORES** (5 s, dont 1,5 s d'annonce plein écran de la question suivante) | Automatique | Fin du délai, ou l'hôte avance. Toujours suivi de la QUESTION suivante (en Pas à pas : STARTING, puis la QUESTION suivante ; jamais après la dernière question) |
| **PAUSED** | Hôte (bouton) ou déconnexion de l'hôte | L'hôte reprend. La partie revient à l'état mémorisé dans `pausedFrom`, avec le temps restant `remainingMs` (la nouvelle fin de phase est recalculée à partir de l'heure du serveur) |
| **END** | Hôte | « Changer de jeu » : l'hôte ouvre le catalogue (`nextGameAt` public : la TV et les joueurs affichent « L'hôte choisit le prochain jeu… ») ; le jeu choisi remplace le précédent et la partie revient au lobby avec le même code, les mêmes joueurs (pseudos, avatars), les mêmes équipes et les mêmes exclus ; scores, réponses, séries, Bluff et Gribouille remis à zéro (pas de cumul des scores). Revenir sans choisir : retour à l'écran de fin ; de même après « Reprendre la partie » (app fermée pendant le choix : le choix est annulé, l'hôte retouche « Changer de jeu »). Pendant le choix, l'absence de l'hôte (section 6.6) est affichée aux joueurs et à la TV. « Quitter » : suppression immédiate de la partie |

Les durées sont des constantes de configuration, ajustables après les tests.

### 5.1 Rythme : Pas à pas et Suspense

Deux réglages de la partie (`settings.stepByStep`, `settings.suspense`), combinables. **Pas à pas est le mode par défaut** (`stepByStep` vaut true à la création d'une partie) ; l'hôte choisit l'option **Automatique** (`stepByStep` false) pour que les questions s'enchaînent seules. Suspense est désactivé par défaut. Une partie sans le champ (créée par une ancienne version de l'app) reste en Automatique.

**Pas à pas** : l'hôte décide quand la partie avance après chaque question.
- REVEAL et SCORES n'ont **pas d'échéance** (`phaseEndsAt = 0`) : seule une action de l'hôte les fait sortir. QUESTION garde son chrono.
- Un gros bouton jaune (même action que « Passer ») est nommé d'après sa destination : **Voir le classement** (pendant la révélation), **Question suivante** (pendant le classement, ou pendant la révélation en Suspense), **Classement final** (pendant la révélation de la dernière question, qui mène directement à l'écran de fin). Un verrou évite qu'un double appui saute une étape ; le bouton est absent pendant la pause.
- Pause puis reprise pendant l'attente : la partie revient à l'état attendu, toujours sans échéance (elle ne repart pas seule).
- **3-2-1 avant chaque question** : après l'action de l'hôte (« Question suivante »), la partie passe en STARTING pendant 3 s, avec `currentIndex` déjà sur la question suivante et sans question publiée, puis en QUESTION. L'hôte a le temps de poser son téléphone ; le chrono de la question (et la Rapidité) ne part qu'à son affichage, comme pour la première question. TV : « Prêts ? », 3-2-1, « GO ! », et « Question N / M » (« Manche N / M » à Gribouille) ; téléphones : « Prêt ? » et le même décompte. Personne ne peut répondre pendant le décompte. Pause possible (reprise avec le temps restant) ; « Passer » mène tout de suite à la question. La musique en cours continue (pas de retour à la musique d'attente). En Automatique, pas de 3-2-1 entre les questions : l'annonce plein écran « Question N » du classement en tient lieu.
- Les joueurs affichent « En attente de l'hôte pour la suite… » à la place du compte à rebours, la TV son bandeau après 20 s (section 4.3), et jamais l'annonce plein écran « Question N ». Un joueur qui se reconnecte pendant l'attente retrouve le même écran.

**Suspense** : pas de classement en cours de partie, seulement à la fin.
- REVEAL mène directement à la QUESTION suivante, ou au podium (END) après la dernière question ; SCORES n'est jamais affiché.
- Révélation sans rang chez les joueurs (seulement les points gagnés) ; onglets d'étapes sans Classement ; avatars de la TV triés par pseudo pendant la question.
- **Limite acceptée** : l'hôte continue d'écrire `score` et `rank` de chaque joueur après chaque question (lisibles par tout utilisateur connecté) ; seul l'affichage les masque. Un joueur averti pourrait les consulter.

**Combinaison** : en Pas à pas + Suspense, la révélation attend l'hôte, puis « Question suivante » mène au 3-2-1 de la question suivante (« Classement final » : directement à l'écran de fin).

### 5.2 Contrôle : validation des réponses libres par l'hôte

Option de la partie (`settings.control`), disponible seulement en Réponse libre.

- **Fin de la question** : l'hôte corrige automatiquement chaque réponse (section 6.3) et écrit, dans `answers`, le résultat automatique et les points d'une réponse entièrement juste (`fullPoints`, Rapidité comprise, calculée sur la fin de la question). La partie passe en VALIDATION, **sans échéance** (`phaseEndsAt = 0`).
- **Écran de l'hôte** (maquette V1) : étapes « Question / Validation / Révélation », l'énoncé, la réponse attendue et les autres écritures acceptées, puis les réponses **regroupées** quand elles sont identiques après normalisation : texte, badge (EXACT, ALIAS, FAUTE DE FRAPPE ?, À VÉRIFIER, TOUT DANS LE TITRE, FAUX, MASQUÉ), avatars et nombre de joueurs, œil pour masquer la réponse sur la TV, interrupteur ✓ / ✕ (deux, titre et artiste, pour un blind test « les deux »). Les coches suivent la correction automatique tant que l'hôte n'y touche pas ; une décision vaut pour toutes les réponses identiques. En bas : « N acceptées · N à moitié · N refusées » et **« Valider les réponses »**.
- **« Valider les réponses »** (ou « Passer ») : révélation avec les décisions de l'hôte, qui ont le dernier mot ; une réponse acceptée rapporte ses `fullPoints` (la moitié par partie juste en « les deux »). Les décisions restent dans l'app de l'hôte jusqu'à ce moment : jamais écrites dans la base.
- **TV** : l'énoncé, « L'hôte valide les réponses… » et le nombre de réponses reçues. **Joueurs** : « L'hôte valide les réponses… » avec le rappel de leur réponse.
- **Sans Contrôle** : pas de VALIDATION, la correction automatique décide seule et la révélation suit directement la question.
- **Interactions** : pause possible pendant la validation (reprise sans échéance, coches gardées) ; en Pas à pas, la révélation qui suit attend l'hôte ; en Suspense, la révélation mène à la question suivante ; hôte absent : le message d'absence s'affiche comme ailleurs, et la validation n'est jamais vue comme « bloquée » (pas d'échéance) ; un joueur qui se reconnecte retrouve l'écran d'attente.
- **Limite acceptée** : si l'app de l'hôte est tuée pendant la validation, ses coches sont perdues ; à son retour, elles repartent de la correction automatique.

---

## 6. Règles du jeu

### 6.1 Durées
- **Nombre de questions** : un quiz choisi seul (affiche, fiche) : ses 10 premières questions. Quiz, un ou plusieurs thèmes choisis dans le catalogue (« Tout » compris) : 10, 20 ou 30 questions tirées dans l'union des thèmes. Bluff, « Mon mélange » (quiz cochés dans la liste) : 10, 15 ou 20 questions tirées dans les quiz choisis. Une option est grisée si l'ensemble n'a pas assez de questions. Tirage : d'abord les questions jamais jouées sur le téléphone de l'hôte, puis les plus anciennement jouées ; il est mémorisé dans la partie (`questionRefs`, lisible par l'hôte seul) pour survivre à une relance de l'app ; Changer de jeu tire à nouveau. Données : `settings.themes` ou `settings.quizIds`, et `settings.questionCount` (10, 15, 20 ou 30).
- **Choix multiples** : 20 secondes par question.
- **Réponse libre** : 30 secondes par question, quiz comme blind test (l'extrait joue alors toute la preview de 30 s).
- **Bluff** : écriture 75 s, vote sans minuteur, révélation : les fausses propositions se retournent (2 s chacune jusqu'à 6, puis de plus en plus vite, 0,4 s à partir de 12, 12 s au plus en tout), puis 4 s pour la vraie réponse (section 16).
- **Blur** : 20 s par image, toujours ; 10, 15 ou 20 images (section 23).
- Chaque question peut surcharger sa durée.
- **Durée d'une partie** : 10 questions représentent environ 5 à 7 minutes selon le mode de réponse (10 questions au MVP, décision 12.5).
- **Durée affichée sur la fiche** : calculée d'après les réglages choisis (chrono, validation estimée à 15 s avec Contrôle, révélation, et classement sauf en Suspense), au rythme du mode Automatique, aussi en Pas à pas (estimation : l'hôte peut aller plus vite ou plus lentement).

### 6.2 Points
- **Bonne réponse** : 100 points.
- **Option Rapidité** : bonus proportionnel au temps restant. `points = 100 + arrondi(100 × temps restant / durée de la question)`, soit de 100 à 200 points.
- **Mauvaise réponse ou absence de réponse** : 0 point.
- **Blind test « les deux » en Réponse libre** : le titre et l'artiste rapportent chacun la moitié des points (Rapidité comprise) ; résultat ✓ (les deux), ½ (un des deux) ou ✗.
- **Bluff** : 500 points pour un vote sur la vraie réponse, 750 par joueur piégé pour chaque auteur de la proposition ; pas de bonus de rapidité (section 16).
- **Blur** : de 1 000 à 100 points selon le temps de réponse (section 23).
- Le temps de réponse est mesuré avec l'horodatage du **serveur**, pas celui du téléphone.
- Pause pendant une question : le bonus de rapidité des réponses données avant la pause est légèrement surévalué, plafonné à 100 (approximation acceptée au MVP).

### 6.3 Validation des réponses libres
- **Saisie** : 60 caractères au plus par champ ; un blind test « les deux » a deux champs (titre, artiste), un seul rempli suffit.
- **Normalisation** : minuscules, sans accents, sans ponctuation ni espaces superflus, sans article initial (le, la, les, l', un, une, des, du, de la, the) ; « & », « and » et « et » sont équivalents.
- **Réponses acceptées** : `acceptedAnswers` de la question (variantes : nom seul, nombre en chiffres et en lettres…) ; pour un blind test, aussi le titre (et le titre sans sa parenthèse), l'artiste et leurs alias selon `ask` (section 8).
- **Correction automatique**, au meilleur niveau obtenu contre l'une des réponses acceptées :
  - *exact* : identique après normalisation, acceptée ;
  - *faute de frappe* : une faute (insertion, suppression, remplacement, inversion de deux lettres) dès 5 lettres, deux dès 10 lettres, acceptée ; jamais sur un nombre : un nombre en plus, en moins ou différent donne au mieux *proche* (« La Reine des Neiges 2 » n'est pas « La Reine des Neiges », « Apollo 13 » n'est pas « Apollo 11 ») ;
  - *proche* : une faute de plus que permis, ou l'une contient l'autre (« Hallyday » pour « Johnny Hallyday »), **refusée** mais mise en évidence pour l'hôte en Contrôle ;
  - *faux* : tout le reste.
- **Contrôle** (section 5.2) : l'hôte a le dernier mot sur chaque réponse ; sans Contrôle, la correction automatique décide seule.
- **Affichage sur la TV** : uniquement à la révélation, réponses identiques regroupées, 8 groupes au plus (les plus nombreux d'abord), filtrées par l'hôte avant publication : un mot interdit (liste courte, mots entiers, pluriels compris) ou un groupe masqué par l'hôte s'affiche « ••• ». Le texte brut des joueurs n'est jamais publié.

### 6.4 Équipes (option Groupe)
Maquettes `docs/design/groupe/` : G1 à G4, L, E, R. Compatible avec tous les modes et options. Chaque joueur répond toujours sur son téléphone et garde son score individuel.
- **Équipes fixes** : Rose (étoile), Cyan (rond), Or (triangle), Vert (carré), de 2 à 4 dans cet ordre (avec 2 équipes, Rose et Cyan). Le symbole accompagne toujours la couleur. Nombre proposé : le plus grand qui laisse au moins 2 joueurs par équipe ; l'hôte le change de 2 à 4.
- **Page « Équipes »** (maquette E1, ouverte depuis la ligne « Équipes » du salon) : retour, consigne d'une phrase en haut selon l'état (par exemple « Choisis comment former les équipes. », « Appuie sur TIRER AU SORT, puis VALIDER LES ÉQUIPES », ou ce qui manque, avec la raison et quoi faire), façon de former les équipes, nombre d'équipes, une grande carte par équipe, zone « Sans équipe », et deux boutons : **Tirer au sort** et **Valider les équipes**. Un seul est mis en avant (le gros bouton jaune) selon l'état, l'autre est discret. Les choix sont enregistrés tout de suite ; « Valider » et le retour ramènent au salon. Dans tous les modes, l'hôte peut déplacer un joueur : il le touche, puis touche une équipe (ou « Sans équipe »).
- **Jamais de joueur sans équipe à l'insu de l'hôte** : la page « Équipes » affiche en tête « N joueurs à répartir » (avant le tirage), puis « N placés · M sans équipe » ; si M > 0 (arrivée après le tirage, équipe supprimée), une alerte bien visible avec **Refaire le tirage**. Le lancement est refusé tant qu'un joueur est sans équipe (« M joueurs sans équipe : ouvre Équipes et refais le tirage. », ligne « Équipes » du salon : « M sans équipe »). TV : ligne « Sans équipe (M) » toujours visible, en couleur d'alerte ; une colonne qui ne pourrait pas montrer tous ses membres affiche « +N » (jamais de membre masqué en silence).
- **Retardataires** : un joueur qui rejoint le salon après la validation des équipes (et sans nouveau tirage depuis) est placé par l'app de l'hôte dans l'équipe la moins nombreuse (égalité : Rose, Cyan, Or, Vert) ; plusieurs arrivées sont placées une à une, en recomptant (équipes équilibrées). Rien avant la validation ni pendant un tirage. Un joueur qui part puis revient garde son équipe. L'hôte qui s'inscrit après la validation est placé comme les autres. Le téléphone du joueur affiche « Tu as rejoint l'équipe X » quelques secondes. Sans app de l'hôte ouverte, l'alerte « sans équipe » reste le recours. Aucune règle de la base nouvelle : l'hôte écrit déjà l'équipe des joueurs.
- **Façons de former les équipes** :
  - *Au hasard* (par défaut) : tirage équilibré (tailles égales à un joueur près). Si l'hôte n'a pas tiré au sort, le tirage se fait au lancement ; s'il a tiré, ses équipes sont gardées.
  - *Je choisis* : l'hôte place chaque joueur.
  - *Ils choisissent* : chaque joueur choisit son équipe sur son téléphone et peut en changer jusqu'au lancement (pas de tirage, il écraserait leurs choix).
- **Option proposée** : au salon seulement, dès 4 joueurs connectés (l'hôte compte s'il joue). Jamais coupée d'office : si des joueurs se déconnectent (téléphone en veille) ou sont retirés, l'option et les équipes restent ; le lancement est refusé, en direct au-dessus du bouton grisé, avec « Il faut au moins 4 joueurs pour jouer par équipes. », jusqu'à leur retour ou jusqu'à ce que l'hôte coupe l'option. Changer de jeu garde l'option et les équipes.
- **Lancement** : au moins 4 joueurs connectés, chacun dans une équipe, au moins 2 joueurs par équipe (avec le tirage du lancement, la taille des équipes qu'il formera). Plus aucun changement d'équipe après le lancement.
- **Score d'équipe** : à la fin de chaque question, **moyenne** des points des joueurs de l'équipe connectés à ce moment (un joueur présent sans réponse compte 0 ; un joueur déconnecté n'est pas compté). Avec Contrôle, la liste des présents est figée à la fin de la question, avant la validation. Le score d'une équipe est la somme de ces moyennes ; égalités comme pour les joueurs (section 6.5). **Exception, Blur** : pas de moyenne, l'équipe garde sa meilleure réponse, réduite selon ses mauvaises lettres (section 23).
- **Affichages** : rang de l'équipe, rang du joueur dans son équipe et meilleur joueur de chaque équipe, seulement au classement et à la fin (écrans des sections 4.2 et 4.3).
- **Changer de jeu** garde les équipes.

### 6.5 Classement
- En cas d'égalité, les joueurs partagent le même rang et le suivant est sauté (1er, 1er, 3e).
- Le classement est mis à jour **après chaque révélation**, pas pendant la question, pour ne pas influencer les joueurs. Il ne s'affiche que sur l'écran Classement et à la fin, jamais à la révélation.
- En Suspense, il n'est affiché qu'à la fin (section 5.1).

### 6.6 Joueurs et connexion

- **Connexion requise** : sans internet (état de la connexion à la base et vrai appel au serveur, confirmés après 1,5 s ; un Wi-Fi sans internet compte comme hors ligne), au lancement ou à tout moment, une fenêtre bloque l'app et le site des joueurs par-dessus l'écran, sans rien démonter : elle se ferme seule au retour du réseau et la partie reprend où elle en était.
- **Lien ou QR code** : `/join/CODE`, code mis en forme comme à la saisie (majuscules, espaces et séparateurs retirés). Une lecture refusée est retentée une fois, session rafraîchie, avant d'afficher « Partie introuvable ou terminée ».
- **Nombre de joueurs** : 2 à 20, hôte compris. Cette limite est une constante, relevable plus tard. Elle protège la lisibilité du classement sur la TV et les coûts. **[À VALIDER]**
- **Pseudo** : 2 à 12 caractères, sans espace au début ni à la fin (l'app le nettoie avec `trim()` avant l'envoi ; les règles de la base refusent un pseudo mal formé), unique dans la partie sans tenir compte de la casse, filtre de base contre les mots interdits. L'app joueur vérifie l'unicité avant l'inscription ; l'hôte la vérifie en plus et retire un joueur en double.
- **Avatar** : choisi dans une liste prédéfinie d'environ 24. Pas d'envoi de photo.
- **Rejoindre après le lancement** : impossible, sauf reconnexion d'un joueur déjà présent.
- **Joueur déconnecté** : il garde son score, peut revenir avec le même pseudo et retrouve l'état en cours. Il obtient 0 point aux questions manquées.
- **Hôte absent** : s'il met l'app en arrière-plan, la partie se met en pause. L'heure de son départ (`hostLeftAt`) est notée :
  - par l'app de l'hôte, quand il quitte l'écran de la partie en cours (retour confirmé : pause, puis départ noté), le salon (retour confirmé : « Quitter le salon ? Les joueurs attendront ton retour 5 minutes. ») ou l'écran de fin autrement que par « Quitter » ;
  - par le serveur, en cas de coupure (app fermée, réseau perdu), y compris pendant le choix du prochain jeu (« Changer de jeu » : l'écran de la partie reste ouvert sous le catalogue).
  Joueurs et TV affichent alors « En attente de l'hôte… » avec le temps avant suppression. En fin de partie, seulement pendant le choix du prochain jeu (`nextGameAt` écrit) : sinon le podium reste affiché. À son retour (« Reprendre la partie » sur l'accueil), la partie est en pause, l'heure de départ est effacée et l'hôte reprend lui-même. S'il ne revient pas dans les 5 minutes, la partie est supprimée par un joueur ou la TV encore connecté, ou par l'app de l'hôte à son retour sur l'accueil (en fin de partie aussi). Si plus personne n'est connecté et que l'hôte ne rouvre jamais l'app, la session reste dans la base : limite acceptée (invisible, impossible à rejoindre, quelques Ko), sans Cloud Function.
  - **« Reprendre la partie »** (accueil de l'hôte) : affiché dès qu'un code de partie est gardé sur le téléphone. Le code est gardé à la création de la partie et de nouveau à « Changer de jeu » (le salon continue avec le même code) ; il est oublié sur l'écran de fin tant qu'aucun prochain jeu n'est en cours de choix. Il ne disparaît que sur une réponse certaine : partie absente, partie d'un autre hôte, partie terminée sans prochain jeu en cours de choix, ou hôte absent depuis plus de 5 minutes (l'app supprime alors la partie, seulement après une lecture réussie). En cas de doute (erreur, réseau), il reste et la vérification recommence toutes les 5 s. « Terminer la partie » garde le podium (partie terminée : le bouton n'est plus proposé) ; « Quitter », sur l'écran de fin, supprime la partie tout de suite.
  - Le serveur peut mettre jusqu'à une minute à détecter la coupure. Dès qu'il perd la connexion, le téléphone de l'hôte gèle la partie (aucune transition, contrôles masqués, message « Connexion perdue… la partie est en attente »). Au retour du réseau, il met la partie en pause avec le temps qui restait au moment de la perte.
  - Joueurs et TV : si une phase (3-2-1, question, révélation, classement) dépasse son échéance de plus de 5 s sans changer, ils affichent « En attente de l'hôte… » à la place du chrono figé. Le message d'absence ci-dessus reste prioritaire.
- **Cast interrompu** : la question ne s'affiche que sur la TV. Si la session Cast se termine sans que l'hôte l'ait demandé, la partie se met en pause (même pause que le bouton Pause) et l'hôte voit « Cast interrompu : reconnecte la TV, puis reprends ». Il relance le Cast : la TV reprend à l'état courant, car l'état est stocké sur le serveur. La reprise est manuelle.
- **Affichage TV sans Cast (plan B)** : l'adresse du récepteur avec le code (`https://quiz-in-7dbd6.web.app/?code=CODE`, copiable depuis le bloc « Rejoindre sans TV » du salon de l'hôte) s'ouvre dans n'importe quel navigateur en plein écran, par exemple sur un PC branché en HDMI. L'affichage est identique à celui du Cast, de 1280×720 à 1920×1080.
- **Code de salle** : 4 caractères, sans caractères ambigus (pas de O/0, I/1). Le QR code encode un lien du type `https://quizin-play.web.app/join/CODE` (site Firebase Hosting des joueurs, distinct de celui du récepteur TV). Une partie est supprimée automatiquement 24 heures après sa fin, ou dès que l'hôte quitte la partie.

### 6.7 Animations et sons
- **Pendant la question** : animations **discrètes** qui ne distraient pas ceux qui réfléchissent. Exemple : les avatars de ceux qui ont répondu s'illuminent, fond légèrement animé.
- **Pendant la révélation et le classement** : animations plus riches (confettis, montée au podium) pour amuser ceux qui ont fini de répondre.
- **Sons** : désactivés par défaut au MVP.
- **Performance** : animations légères (CSS), pour tourner sur de vieux Chromecast.

---

## 7. Modèle de données (première version)

Base : Firebase Realtime Database.

```
quizzes/{quizId}                      // lisible par tout utilisateur connecté
  title, theme, gameType: "quiz|blindTest", language: "fr"
  difficulty: 2.3                     // moyenne des questions
  difficultyLabel: "Moyen"
  questionCount: 10, estimatedMinutes: 6     // durée estimée en Choix multiples (mode par défaut)
  description                         // 160 caractères au plus
  audience: "all|kids|experts"        // Tout public, Enfants, Experts
  poster: "pink|blue|green|orange|red|cyan|violet|gold"   // palette du dégradé de l'affiche
  addedAt: "AAAA-MM-JJ"               // rangée « Nouveautés »
  featuredRank?: 1 à 10               // place dans le « Top 10 cette semaine » de son onglet (quiz ou blind test), choisie à la main
  level?: "easy|medium|hard|impossible|mixed"   // sinon déduit de difficulty ; « impossible » et « mixed » (« Tous niveaux ») : blind tests seulement
  genre: "pop|rock|rap|chanson|discoFunk|electro"   // blind test seulement (obligatoire) : genre principal (catalogue BT5)
  decade: 1960…2020 | "all"           // blind test seulement (obligatoire) : décennie, « all » = Toutes époques
  explicitLyrics?: true               // blind test seulement, calculé par le build : un morceau au moins est marqué « paroles explicites » par Deezer (permis en rap seulement) ; pastille « Paroles explicites » sur la fiche
  // Catalogue BT5 : onglets Genre / Années / Difficulté en tuiles, compteurs calculés dans l'app ; une tuile
  // ou un niveau sans blind test n'est pas affiché (« Impossible », « Électro » tant qu'ils sont vides).
  // Champs d'affichage facultatifs à la lecture : valeur par défaut si absents (fiches importées avant leur ajout)

questions/{quizId}/{index}            // chargé par l'hôte seul ; lisible par tout utilisateur connecté au MVP (voir « Limites connues »)
  (voir section 8)
  music?: { source: "deezer", id, title, artist, startS? }   // blind test (section 15) ; startS + timer de la question ≤ 30 s

config/blindTestV2Enabled             // interrupteur à distance du blind test : absent ou false = désactivé ; lisible connecté, modifiable dans la console seulement
config/blindTestEnabled               // ancien interrupteur, lu par les apps 1.0.1 et 1.1.0 : toujours false (elles ignorent les questions de difficulté 4)
config/appVersion/{android|ios}       // mise à jour disponible (section 21) : { latest, minimum, storeUrl, enabled } ; lisible connecté, modifiable dans la console seulement

sessions/{code}
  hostUid, quizId
  status: "lobby|starting|question|reveal|validation|scores|paused|ended"
  settings: { answerMode: "free|choice", speedBonus, control, teams, stepByStep?, suspense?, teamMode?, teamCount? }   // rythme (section 5.1) : absent = désactivé ; stepByStep vaut true à la création (Pas à pas par défaut)
    // teamMode : "random|host|players" (absent = random) ; teamCount : 2 à 4, écrit avec chaque action d'équipe et figé au lancement
  currentIndex
  questionCount                       // écrit par l'hôte au lancement uniquement, public en lecture
  phaseStartedAt, phaseEndsAt         // horodatage serveur ; phaseEndsAt = 0 : phase sans échéance (Pas à pas, VALIDATION)
  pausedFrom?, remainingMs?           // renseignés en PAUSED : état à reprendre et temps restant de la phase
  hostLeftAt?                         // heure serveur du départ de l'hôte (écrite par onDisconnect), public ; effacée à son retour
  currentQuestion: { text, options?, difficulty, timeLimit, ask?, audio? }   // SANS la bonne réponse
    // options : Choix multiples seulement ; ask : blind test en Réponse libre (title|artist|both)
    audio?: { url, startS, durationS }                         // blind test : adresse temporaire, jamais l'identifiant ni le titre ; durationS ≤ timeLimit
  reveal: { correctAnswer, explanation, music?, stats }        // publié à la révélation
    music?: { title, artist, source }                          // blind test : affiché avec la mention de la source
    stats.choiceCounts?: [n0, n1, n2, n3]                      // Choix multiples : réponses par proposition
    stats.freeAnswers?: [{ value, playerIds, verdict }]        // Réponse libre : 8 groupes au plus, texte filtré (« ••• »), verdict correct|partial|wrong
    results?: { [uid]: { correct, points, partial?, parts? } } // résultat de chaque joueur ayant répondu ; partial et parts { title, artist } : blind test « les deux »
    // reveal reste en place pendant SCORES et est effacé au passage à la question suivante
  players/{uid}: { name, avatar, score, rank, connected, team? }
    // name, avatar : écrits par le joueur, dans le lobby uniquement
    // team : "pink|cyan|gold|green", en lobby seulement : par le joueur lui-même en mode « Ils choisissent », sinon par l'hôte ; Or si teamCount ≥ 3, Vert si teamCount = 4
    // connected : écrit par le joueur (voir « Présence ») ; score, rank : écrits par l'hôte
  answers/{index}/{uid}: { value, artist?, submittedAt, correct, points, partial?, fullPoints? }   // lisible UNIQUEMENT par l'hôte
    // value, submittedAt : écrits une seule fois par le joueur, en QUESTION, pour la question courante
    // value : texte de 1 à 60 caractères (Réponse libre ; vide permis si artist est présent) ou index 0 à 3 (Choix multiples)
    // artist : blind test « les deux », texte de 1 à 60 caractères
    // submittedAt : horodatage serveur, au plus phaseEndsAt + 1 000 ms (tolérance réseau)
    // correct, points, partial, fullPoints : écrits par l'hôte (fullPoints : points d'une réponse entièrement juste, pour Contrôle)
  answeredBy/{index}/{uid}: true      // lisible par tout utilisateur connecté
    // écrit par le joueur en même temps que sa réponse : indique QUI a répondu, jamais QUOI
  // Bluff (section 16) :
  bluffs/{index}/{uid}: { text, submittedAt }        // écrit par le joueur pendant l'écriture (réécrit après un refus) ; lu par lui et l'hôte
  bluffChecks/{index}/{uid}: { verdict, refusals, submittedAt }   // verdict de l'hôte (ok|truth|forbidden|empty) ; lu par le joueur concerné et l'hôte
  bluffedBy/{index}/{uid}: true       // proposition acceptée (qui, jamais quoi) ; public
  bluffChoices/{index}: [{ text, kind, authors? }]   // choix du vote avec type (truth|bluff|decoy) et auteurs ; hôte seul
  bluffOwn/{index}/{uid}: n           // index du choix du joueur (il ne peut pas le voter) ; lu par lui seul et l'hôte
  votes/{index}/{uid}: { value, submittedAt }        // vote, écrit une fois pendant VOTE ; hôte seul
  votedBy/{index}/{uid}: true         // a voté (jamais pour quoi) ; public
  bluffPoints/{index}/{uid}: n        // points de la question ; hôte seul
  // currentQuestion.choices (pendant VOTE) : textes des choix mélangés, sans type ni auteur
  // reveal.stats.bluffChoices : les choix avec auteurs et votants, publiés à la révélation
  // Groupe (section 6.4), écrits par l'hôte, lisibles par tout utilisateur connecté :
  teams/{team}: { score, rank }        // classement des équipes
  teamPoints/{index}/{team}: n        // moyenne de l'équipe à la question index
  teamPresence/{index}/{uid}: true    // joueurs comptés à la fin de la question
  teamDrawAt                          // heure serveur du dernier tirage de l'hôte (écran « Tirage des équipes » de la TV)
```

**Accès** (règles de sécurité dans `database.rules.json`)
- `sessions` n'est jamais lisible en entier. Seul l'hôte (`hostUid`) peut lire `sessions/{code}` d'un bloc. Les autres (joueurs, TV) lisent chaque champ séparément ; tous sauf `answers` sont lisibles par un utilisateur connecté. Joueurs et TV s'abonnent à la même liste de champs (`shared/publicFields.ts`), qui suit le type de la session : un nouveau champ ne peut pas être oublié d'un côté.
- L'hôte écrit tout le reste de la session. `hostUid` est fixé à la création et ne change plus.
- `currentQuestion` refuse tout champ autre que `text`, `options`, `difficulty`, `timeLimit`, `ask`, `audio`, `choices` : la bonne réponse ne peut pas y être publiée par erreur (en Bluff, `choices` la contient, mélangée, sans la désigner).
- Bluff : un joueur écrit sa proposition seulement pendant l'écriture d'un Bluff, tant qu'elle n'est pas acceptée et qu'il lui reste un essai (3 refus au plus) ; il vote une fois, pendant VOTE, pour un choix existant qui n'est pas le sien (`bluffOwn`). Il ne lit que sa proposition, son verdict et son propre choix.
- Un joueur n'écrit ni `correct`, ni `points`, ni `partial`, ni `fullPoints`, et aucune réponse hors de QUESTION (donc pas pendant VALIDATION).

**Présence**
- Chaque joueur écrit `connected: true` à chaque connexion (détectée via `.info/connected`) et enregistre auprès du serveur une écriture `connected: false` à exécuter s'il se déconnecte (`onDisconnect`). C'est le serveur Firebase qui l'exécute : la présence se met à jour même si le téléphone se met en veille ou perd le réseau.
- « Tous les joueurs connectés ont répondu » (section 5) se calcule avec `players/*/connected` et `answeredBy/{currentIndex}`.

**Limites connues du MVP**
- **Catalogue lisible** : `questions/` doit être lu par l'hôte, et n'importe quel utilisateur anonyme peut devenir hôte. Le catalogue (avec les bonnes réponses) est donc lisible par tout utilisateur connecté. Un joueur averti pourrait le consulter ; c'est accepté pour une soirée entre amis. Correction possible plus tard : servir les questions par une Cloud Function.
- Les règles ne peuvent ni compter les joueurs (`MAX_PLAYERS`) ni garantir l'unicité du pseudo : c'est l'hôte qui le vérifie et retire un joueur en trop.
- **Écrans de l'hôte sur le web** : le site des joueurs est construit à partir du même code que l'app hôte. L'accueil (catalogue) et l'écran de test redirigent vers `/join`, mais les écrans de l'hôte (`/quiz/...`, `/host/...`) restent atteignables par leur adresse directe. L'app hôte est prévue pour Android ; la protection contre la création de parties en masse (Firebase App Check) viendra après le MVP.
- **Suspense** : les scores et rangs restent écrits dans la base pendant la partie ; seul l'affichage les masque (section 5.1).
- **Contrôle** : les coches de l'hôte ne sont gardées que dans son app jusqu'à « Valider les réponses » (section 5.2).
- **Filtre des réponses libres** : liste courte de mots interdits, mots entiers ; un mot légitime de la liste est masqué lui aussi. L'hôte peut masquer en plus n'importe quel groupe (Contrôle).
- **Reprise d'un joueur** : elle repose sur sa session anonyme Firebase, conservée par le navigateur. Le joueur retrouve sa place en revenant depuis le même navigateur sur le même appareil. Changer d'appareil ou de navigateur, ou effacer les données du site, crée un nouvel uid : il ne peut pas reprendre sa place.

**Principes**
- **L'hôte est l'autorité de la partie** : il fait avancer les états, calcule la validité des réponses et les points. Il garde donc l'écran allumé pendant la partie.
- **La bonne réponse n'est jamais envoyée aux joueurs avant la révélation.** Seul l'hôte charge le catalogue de questions, et il publie la bonne réponse au moment de la révélation. Cela évite la triche en inspectant le navigateur (voir la limite connue sur le catalogue ci-dessus).
- **Un joueur ne peut écrire que sa propre réponse**, et seulement pendant l'état QUESTION. Les réponses des autres ne lui sont pas lisibles avant la révélation.
- **Authentification anonyme** pour tout le monde (hôte, joueurs, TV).

---

## 8. Format d'une question

| Champ | Description |
|---|---|
| `id` | Identifiant unique |
| `text` | Énoncé (140 caractères maximum, lisible sur TV) |
| `options` | 4 propositions, une seule correcte |
| `correctIndex` | Position de la bonne proposition |
| `acceptedAnswers` | Liste des réponses acceptées en Réponse libre |
| `difficulty` | 1 (Facile), 2 (Moyen), 3 (Difficile), 4 (Impossible, blind tests seulement) |
| `explanation` | Optionnel, affichée à la révélation |
| `timeLimit` | Optionnel, remplace la durée par défaut |
| `ask` | Blind test, obligatoire : ce que la question demande, `title` (« Quel est ce titre ? »), `artist` (« Quel artiste ? ») ou `both` (« Quel est ce morceau ? » ; deux champs en Réponse libre) |
| `music.titleAliases`, `music.artistAliases` | Blind test, facultatifs : autres écritures acceptées en Réponse libre (« Gims », « ACDC ») |
| `media` | Réservé pour plus tard (image, audio, vidéo) |

**Le mode de réponse est un réglage de la partie, pas du quiz.** Chaque question doit donc fonctionner dans les deux modes : une réponse courte et sans ambiguïté en libre, quatre propositions plausibles en choix multiples. Pas d'énoncé qui suppose les propositions sous les yeux (« Lequel de ces… », « parmi ») ; le build vérifie que la bonne proposition est acceptée en réponse libre et qu'aucune mauvaise ne l'est (alias compris).

**Exemple**
```json
{
  "id": "q-0001",
  "text": "Quelle planète est la plus proche du Soleil ?",
  "options": ["Mars", "Mercure", "Vénus", "La Terre"],
  "correctIndex": 1,
  "acceptedAnswers": ["mercure"],
  "difficulty": 1,
  "explanation": "Mercure orbite à environ 58 millions de km du Soleil."
}
```

**Question de Bluff** (quiz de type `bluff`, section 16) : pas de propositions, mais la vraie réponse, ses autres écritures et 2 ou 3 leurres.

```json
{
  "id": "bcg-02",
  "text": "Quel était le tout premier nom du jeu qui a inspiré le Monopoly, breveté en 1904 ?",
  "answer": "The Landlord's Game",
  "acceptedAnswers": ["Landlord's Game", "Landlords Game"],
  "decoys": ["Magie Immobilière", "Capital Express", "Rue de la Paix"],
  "difficulty": 3,
  "explanation": "Inventé par Elizabeth Magie pour dénoncer les excès des propriétaires fonciers."
}
```

- `answer` et chaque leurre : des phrases de 100 caractères au plus (ils s'affichent parmi les choix du vote), même ton et même longueur, sans mot interdit.
- `acceptedAnswers` : autres écritures de la vraie réponse (une proposition qui les vaut est refusée), éventuellement vide.
- `decoys` : 2 ou 3 leurres crédibles et faux, distincts entre eux ; un leurre qui vaudrait la vraie réponse (exact ou à une faute près) est une erreur du build, un leurre très ressemblant un avertissement.
- Pas de `options`, `correctIndex`, `music` ni `ask`. Une bonne question de Bluff a une réponse courte et peu connue, que personne ne peut deviner à coup sûr.

**Difficulté**
- La difficulté de chaque question est affichée à côté de l'énoncé.
- Celle du quiz est la moyenne des difficultés de ses questions : moins de 1,67 → Facile, jusqu'à 2,33 → Moyen, au-delà → Difficile.

**Règles de contenu**
- Contenu original, jamais copié d'un quiz existant.
- Faits vérifiés auprès d'au moins deux sources.
- Contenu adapté à un public familial.
- Textes en français.

---

## 9. Contraintes techniques

- **Stack** : Expo (React Native) + TypeScript pour l'app et le client joueur web ; Vite + TypeScript pour le récepteur TV ; Firebase (Realtime Database, authentification anonyme, Hosting).
- **Réseau** : Internet requis pour tous. L'hôte et la TV doivent être sur le **même réseau local** pour le Cast. Les joueurs peuvent être sur n'importe quel réseau, y compris en 4G/5G.
- **Latence** : un changement d'état doit apparaître sur tous les écrans en moins d'une seconde.
- **Lisibilité TV** : texte très grand et fort contraste, lisible à 3 mètres, marges de sécurité autour de l'écran.
- **Taille du texte des propositions** : toutes les propositions d'une même question partagent la même taille, celle qu'exige la plus longue (80 caractères au plus) ; jamais de réduction proposition par proposition. Seuils propres à chaque écran (TV : 22 et 40 caractères ; téléphone : 30 et 60), même taille sur la question, la réponse envoyée et la révélation. Rien ne déborde du cadre ; la TV passe en révélation compacte pour les très longues propositions.
- **Polices** : Bowlby One et Nunito sont hébergées avec chaque site (aucune dépendance réseau). Sur le site des joueurs, l'export Expo les range sous `assets/node_modules/` : la règle d'exclusion de l'hébergement `players` ne doit pas exclure `node_modules`. Repli sans-serif sur le web si une police ne charge pas.
- **Langues** : français au MVP, mais tous les textes dans un fichier dédié pour faciliter les traductions.
- **Confidentialité** : uniquement pseudo et avatar, aucun compte, aucun e-mail. Données de partie supprimées sous 24 h. Une politique de confidentialité sera nécessaire pour publier sur les stores. Pas de chat ni d'envoi d'images, car la cible inclut des mineurs.
- **Réponses libres affichées sur la TV** : jamais avant la révélation ; filtre de mots interdits, et l'hôte peut masquer une réponse avec Contrôle (section 6.3).

---

## 10. Critères de réussite du MVP

**Fonctionnels**
- L'hôte choisit un quiz et ses options, puis l'affiche sur sa TV.
- Les joueurs se connectent et répondent.
- On joue une partie jusqu'au bout et on voit le classement final.

**Mesurables** (sur au moins 5 parties tests de 4 à 8 joueurs, dont 2 avec enfants ou personnes âgées)
- 80 % des joueurs rejoignent en moins d'une minute.
- 3 parties sur 4 vont jusqu'au bout.
- Aucun plantage bloquant sur l'ensemble des tests.
- Mise à jour des écrans en moins d'une seconde.

**Qualitatifs**
- Au moins 7 joueurs sur 10 disent qu'ils rejoueraient.

---

## 11. Décisions prises dans cette version

1. Le MVP est un quiz seul de 10 questions (pas de blind test ni de paroles).
2. L'hôte est joueur et administrateur.
3. Le mode de réponse (libre ou choix multiples) se règle à chaque partie.
4. Rejoindre en scannant un QR code, sans compte, avec pseudo et avatar prédéfini.
5. Les joueurs passent par le navigateur au MVP.
6. Réponse définitive après validation.
7. Égalités : même rang.
8. Classement mis à jour après chaque révélation.
9. Le client joueur ne lit jamais `questions/` ; la bonne réponse n'est publiée qu'à la révélation (dans `reveal`). La lisibilité du catalogue par un utilisateur connecté est une limite acceptée au MVP (section 7).
10. Réponse libre : 60 caractères maximum.
11. Le nom reste « Quiz'in ». Logo retenu : variante C (anneau doré, queue rose en diagonale), fichier source `docs/design/logo-1024.png` ; il sert d'icône d'application, d'écran de démarrage, de favicon et d'icône Cast (`docs/design/cast-icon-512.png`).
12. **Pas à pas** (mode par défaut, Automatique en option) : révélation et classement attendent l'hôte, sans échéance ; bouton nommé d'après sa destination ; 3-2-1 avant chaque question (section 5.1).
13. **Suspense** : classement seulement à la fin ; avatars triés par pseudo ; scores et rangs restent écrits dans la base (limite acceptée, section 5.1).
14. Propositions d'une question : une seule taille de texte, celle de la plus longue (section 9).
15. **Réponse libre** : 30 s par question (quiz et blind test) ; correction automatique à quatre niveaux, une faute dès 5 lettres et deux dès 10 (section 6.3).
16. **Contrôle** : validation par l'hôte (et non vote des joueurs, idée de départ), phase VALIDATION sans échéance, décisions gardées dans l'app jusqu'à « Valider » (section 5.2).
17. **Blind test en Réponse libre** : champ `ask` ; « les deux » partage les points 50/50, résultat ✓ / ½ / ✗.
18. **TV en Réponse libre** : réponses fausses affichées, filtrées et regroupées, 8 groupes au plus, masquables avec Contrôle.
19. **Groupe** : 4 équipes fixes avec symbole ; score d'équipe = somme des moyennes par question des joueurs connectés (présent sans réponse = 0) ; trois façons de former les équipes, l'hôte peut toujours déplacer un joueur ; « Au hasard » tire au lancement si l'hôte n'a pas tiré ; Changer de jeu garde les équipes (section 6.4).
20. **Une fonction par écran** : la révélation n'affiche aucun rang ; le rang (joueur, équipe, rang dans l'équipe) n'apparaît qu'au Classement et à la fin (section 4).
21. **Salon allégé** : barre « TV connectée » repliable, carte « Je joue aussi » pour l'hôte, équipes sur une ligne et page « Équipes » plein écran (section 4.1).
22. **Bluff** (section 16) : mode de jeu à part (type de quiz `bluff`), 2 joueurs au minimum, pas de limite propre ; vérification des propositions par l'hôte (message façon Fibbage, 3 essais) ; leurres selon le nombre de joueurs ; 1000 / 500 points, sans Rapidité ; Contrôle désactivé ; une proposition acceptée est définitive.

---

## 12. Questions ouvertes

1. **Quiz'In** -> Le nom reste « Quiz'in » (logo : décision 11).
2. **Joueurs sans limite ou plafonnés à 20 ?** Proposition : 20 au MVP. -> 20 est la limite du nombre de joueurs pour le MVP.
3. **iOS** : confirmer que l'app hôte iOS est reportée et que les joueurs iPhone passent par le web -> Confirmé. 
4. **Redirection du QR code vers l'app** pour ceux qui l'ont installée : proposition de la reporter après le MVP, car elle demande des liens profonds (Android App Links / iOS Universal Links) et un domaine configuré -> Confirmé.
5. **Durée de partie** : rester à 10 questions (environ 10 minutes) ou viser 15 à 20 questions pour atteindre 15 à 20 minutes ? -> Pour le MVP, rester à 10 questions. 
6. **Contrôle** : valider le vote à la majorité, ou une autre règle ? -> Les joueurs décident eux mêmes, pas besoin de faire de règles spécifiques. -> Remplacé : c'est l'hôte qui valide (décision 16).
7. **Groupe** : score d'équipe en moyenne ou en somme ? Équipes choisies par les joueurs ou assignées aléatoirement ? -> En moyenne + les équipes peuvent soit être choisies par les joueurs soient assignées aléatoirement. -> Livré (décision 19).
8. **Priorités** : valider que Contrôle (P1) et Groupe (P2) sortent du premier MVP. -> Validé.
9. **Quiz de lancement** : quels thèmes pour les 10 premiers quiz ? -> Culture G classique

---

## 13. Après le MVP (feuille de route indicative)

- App hôte iOS et redirection du QR code vers l'app joueur.
- Quiz créés par l'hôte (anniversaires, mariages, réunions de famille).
- Packs thématiques et de saison, modèle freemium pour l'hôte.
- Blind test (voir 14, chantier c) et « N'oubliez pas les paroles » (après étude des droits musicaux).
- Mode bars et événements.
- Option d'accessibilité « afficher la question sur le téléphone », pour les joueurs qui voient mal la TV (au MVP, l'énoncé n'est lu que sur la TV).
- Option hôte pour afficher le classement tous les N tours (le classement seulement à la fin existe : Suspense, section 5.1).

---

## 14. Prochains chantiers validés

À traiter dans cet ordre. Aucun ne se code sans un message dédié du développeur pour ce chantier.

a. **Nouveau catalogue de l'hôte** (maquette « S2 ») : sélecteur de jeux en haut (Quiz actif ; Blind test et Paroles marqués « bientôt ») ; puces de thème ; Top 10 de la semaine avec gros chiffres ; rangées d'affiches par thème ; fiche du quiz avec un bouton « Choisir ce quiz ».
b. **Salon de l'hôte** : le lien et le QR code des joueurs sont masqués par défaut sur le téléphone de l'hôte et n'apparaissent qu'après un appui sur « Je n'ai pas de TV » (la TV reste le moyen normal de rejoindre).
c. **Mode blind test** : **codé** (voir section 15), désactivé par défaut par l'interrupteur `config/blindTestV2Enabled`. Extraits de 30 secondes fournis par l'API Deezer, usage gratuit et non commercial, avec mention de Deezer ; source audio interchangeable. **En attente de la réponse écrite de Deezer avant toute publication.**
d. **Publication de l'application Cast** (aujourd'hui limitée aux appareils de test enregistrés).

---

## 15. Blind test

**Principe.** Un quiz de type `blindTest` remplace l'énoncé par un extrait musical. Le son n'est joué **que par l'écran TV** (récepteur Cast, ou navigateur en plan B), jamais par les téléphones. Les joueurs répondent comme d'habitude, en Choix multiples. Énoncés : « Quel est ce titre ? » et « Quel artiste ? », en alternance dans un même quiz, ou « Quel est ce morceau ? ». Toutes les propositions sont « Titre – Artiste » : le téléphone et la TV affichent le titre en gros et l'artiste plus petit dessous ; l'énoncé (`ask`) ne décide que de ce qu'il faut écrire en Réponse libre (octobre 2026, demande de Loann). Blind tests Disney, films et séries (novembre 2026) : on demande l'œuvre, « De quel Disney ? » ou « De quel film ou de quelle série ? », et chaque proposition est « Œuvre – Auteur » (l'œuvre en gros, l'interprète ou le compositeur dessous) ; en Réponse libre, l'œuvre et ses autres noms (titre anglais, épisode) sont acceptés, le titre du morceau aussi. Jamais deux fois la même œuvre (ni deux films d'une même saga) dans une question, une œuvre dans 2 questions au plus par blind test. Le chronométrage, les points et le classement ne changent pas.

**Source des extraits.** Previews de 30 s de l'API publique Deezer, usage gratuit et non commercial, avec mention « Extrait audio et informations : Deezer » à chaque révélation sur la TV, sur la fiche d'un blind test et dans l'écran « À propos et crédits » de l'app. La source est interchangeable : seule l'app de l'hôte l'interroge (`app/src/lib/audio/`, interface `AudioSource`) ; la TV ne connaît qu'une adresse. **Aucune publication tant que Deezer n'a pas répondu par écrit.**

**Interrupteur à distance.** Tuile de l'accueil : « Bientôt » seulement quand la valeur est confirmée ; pendant une lecture ou une coupure, dernier état connu, sinon tuile grisée sans étiquette. `config/blindTestV2Enabled` (absent ou false par défaut ; depuis la refonte de novembre 2026, l'ancien `config/blindTestEnabled` reste à false pour toujours : les apps 1.0.1 et 1.1.0, qui le lisent, rejettent les questions de difficulté 4, un blind test « Impossible » n'y aurait aucune question jouable) : coupé, l'onglet Blind test reste « bientôt », les blind tests sont masqués, leur création et leur lancement sont refusés, et la TV ne joue aucun son. Il se modifie dans la console Firebase, sans nouveau build.

**Adresses des extraits.** Elles expirent environ 15 min après leur obtention. L'hôte les récupère dès le salon (l'API refuse les appels depuis un navigateur), les renouvelle quand il leur reste moins de 5 min et republie celle de l'extrait en cours (y compris pendant une pause). Le lancement est refusé tant qu'un extrait manque (« Extraits audio indisponibles »).

**Réponse libre.** Chaque question précise ce qu'il faut écrire (`ask`, section 8) : le titre, l'artiste, ou les deux (deux champs, la moitié des points chacun). Sont acceptés le titre, le titre sans sa parenthèse, l'artiste, leurs alias et `acceptedAnswers`. Le timer est de 30 s : l'extrait joue toute la preview (seul `startS` = 0 couvre tout le chrono ; au-delà, le build avertit).

**Lecture sur la TV.**
- Pendant QUESTION : l'extrait joue **pendant tout le timer** (20 s, celui des Choix multiples), à partir d'un début propre à chaque morceau (de 0 à 10 s : début + timer ≤ 30 s, durée de la preview). Il démarre avec la phase, calé sur `phaseStartedAt` (une TV qui arrive en retard se recale).
- Fin du timer : le son s'éteint avec lui, par un fondu court (0,4 s). Tous les joueurs ont répondu avant : le son s'arrête aussitôt, par un fondu très court (0,15 s). Chaque démarrage ou reprise part d'un volume nul (fondu de 0,08 s) : pas d'à-coup. **Pas de musique pendant la révélation** (une musique originale rythmera la partie plus tard).
- Pause : le son s'arrête ; reprise à la même position.
- Rien ne révèle le morceau avant la révélation : pas de titre, d'artiste, de pochette ni de lecteur visible ; la TV affiche l'énoncé (« Quel est ce titre ? »…), les propositions et un indicateur d'écoute.
- Extrait illisible après un nouvel essai : « Extrait indisponible », l'hôte peut passer la question.
- Plan B (navigateur d'un PC) : le navigateur exige un geste ; la TV affiche « Cliquez sur cet écran pour activer le son », un clic suffit pour toute la partie. En Cast, le son démarre seul (vérifié sur la box de test, Chrome 92).

**Contenu.** Les fichiers sources donnent l'artiste et le titre (`music`). Public familial : aucun morceau marqué explicite par Deezer, sauf dans les blind tests de rap (décision du 1er novembre 2026 : la plupart des titres de rap récents n'existent chez Deezer qu'en version explicite) ; un morceau n'apparaît que dans un seul blind test. Niveaux (refonte de novembre 2026, lot BT-8) : 1 Facile (tube d'un artiste connu), 2 Moyen (artiste connu, pas l'un de ses titres les plus écoutés), 3 Difficile (artiste moins connu, morceau parmi ses plus connus), 4 Impossible (artiste peu connu, morceau secondaire) ; seuils mesurés chez Deezer dans `scripts/blind-tests/thresholds.json`. Un blind test fait 10 questions : `easy` (10 × 1), `impossible` (10 × 4, public `experts`) ou `mixed` (« Tous niveaux » : 2 × 1, 3 × 2, 3 × 3, 2 × 4, dans cet ordre). `npm run music:lookup -- <quizId>` cherche les morceaux dans l'API (version originale de préférence, jamais une version explicite) et écrit `content/music-check/<quizId>.json` et `.md`. Le développeur écoute chaque morceau et coche `verified`. `npm run build` n'importe un blind test que si tous ses morceaux sont vérifiés ; sinon il l'exclut, avec la liste de ce qui manque.

---

## 16. Bluff

Maquettes `docs/design/bluff/` (B1 à B5). **En cours** : lot 1 (règles du jeu, logique pure, règles de la base) et lot 2 (contenu : validation du build, 10 quiz de 10 questions tirés de la banque de questions de JAJA, en relecture avec `docs/relecture-bluff.md`) codés ; lot 3 (écrans de la TV) codé ; lot 4 (catalogue, réglages, téléphones, boucle de l'hôte) codé, à tester en vraie partie.

**Principe.** Un quiz de type `bluff` ne propose pas de réponses : la question s'affiche sur la TV, et sur les téléphones seulement quand aucune TV n'est présente (voir plus bas) ; chaque joueur invente une **fausse réponse** crédible sur son téléphone ; le jeu mélange les propositions avec la vraie réponse (et des leurres) ; chaque joueur vote pour celle qu'il croit vraie, jamais pour la sienne. Puis révélation (écran propre au Bluff), et classement comme d'habitude (seulement à la fin en Suspense).

**Déroulé.** QUESTION (écriture, 75 s) → VOTE (sans minuteur) → REVEAL (cartes retournées, puis 4 s pour la vraie réponse) → SCORES → question suivante. Pas à pas : la révélation et le classement attendent l'hôte, comme d'habitude ; l'écriture garde son chrono. Suspense : la révélation mène directement à la question suivante, comme d'habitude.

**Joueurs.** 2 au minimum. Bluff : pas de limite propre, limite générale de l'app (`MAX_PLAYERS`, 20). Sur la TV, les choix sont des cartes en une ou deux colonnes selon leur nombre et la longueur de leur texte (des phrases), avec une taille de texte adaptée, toujours lisible en 720p ; sur le téléphone, la liste défile.

**Style au vote.** Pour qu'on ne repère pas la vraie réponse et les leurres à leur orthographe parfaite, l'hôte adapte leur texte, sur l'écran du vote seulement, au style des propositions de la manche (à partir de 2 propositions) : point final et majuscule retirés si la plupart des joueurs n'en mettent pas, accents retirés si aucune proposition n'en a. Jamais la majuscule d'un mot qui peut être un nom propre, jamais l'accent d'un mot dont le sens change (à, où, sûr, marié…). Les propositions des joueurs ne changent pas. Le score passe par l'index du choix ; la révélation montre le texte d'origine. Réglable : `BLUFF_ANSWER_STYLE_LEVEL` (« clean » sans faute, « light » fautes légères, par défaut).

**Écriture.**
- **Des phrases**, pas des mots : 100 caractères au plus (vraie réponse, leurres et propositions des joueurs). Champ de saisie sur plusieurs lignes, avec un compteur « n / 100 » ; les retours à la ligne et espaces superflus sont retirés à l'affichage. L'hôte vérifie chaque proposition (le téléphone du joueur ne connaît jamais la vraie réponse) :
  - **trop proche de la vraie réponse** (ou d'une autre écriture acceptée) : exacte ou à une faute de frappe près (mêmes tolérances que la Réponse libre, section 6.3), un début ou une partie de celle-ci (mots consécutifs, à une faute par mot près : « Toy Story » pour « Toy Story, le premier film… », mais pas un morceau fait seulement de petits mots comme « de la »), la réponse avec des mots en plus, ou presque la même phrase (moins de 20 % de lettres différentes). Majuscules, accents et ponctuation ignorés. Refusée avec « Trop proche de la vraie réponse. Invente-en une fausse à la place », sans dire si c'est exactement elle ;
  - **mot interdit** (même liste qu'en Réponse libre) : refusée, jamais masquée (en plus, pendant le vote et la révélation, l'hôte peut masquer un bluff : « Masquer un bluff » dans ses contrôles, liste repliée par défaut, sans les auteurs ; le bluff s'affiche « ••• » sur la TV et les téléphones) ;
  - **l'exemple de la TV recopié** (identique une fois majuscules, accents et ponctuation retirés) : refusée avec « C'est l'exemple de la TV : invente la tienne. » ;
  - **vide** (que des espaces ou de la ponctuation) : refusée.
- **Exemple** (maquette A, TV seulement) : une question peut avoir un exemple de fausse réponse (champ `example`, écrit dans la forme des leurres, 100 caractères au plus ; ni la vraie réponse ni un leurre). Pendant l'écriture, la TV l'affiche dans un bandeau « EXEMPLE » sous la consigne, entre guillemets français ; jamais parmi les choix du vote. Sans exemple : aucun bandeau. Publié par l'hôte avec la question (`currentQuestion/example`) ; un hôte d'une version antérieure ne le publie pas.
- **3 essais au plus** : après trois refus, le joueur n'a pas de proposition pour cette question. La limite empêche d'utiliser les refus pour deviner la vraie réponse. Le message de refus n'indique pas les essais restants : « Trop proche de la vraie réponse. Invente-en une fausse à la place. » ; exemple de la TV recopié : « C'est l'exemple de la TV : invente la tienne. ». La vraie réponse et l'exemple sont refusés à chaque essai, troisième compris.
- **Hôte qui joue** : sa propre proposition lui arrive d'abord avec une heure estimée, puis avec l'heure du serveur ; seule l'heure de son verdict est alors mise à jour, sans nouveau jugement (sinon sa proposition disparaissait des choix du vote).
- **Une proposition acceptée est définitive.** Son avatar s'allume sur la TV ; rien ne dit qui a écrit quoi avant la révélation.
- Fin anticipée : quand chaque joueur connecté a une proposition acceptée ou n'a plus d'essai (2 s après la dernière).

**Choix du vote.**
- La vraie réponse, les propositions acceptées et des leurres, mélangés au hasard. Chaque question du contenu a **2 ou 3 leurres** écrits d'avance (section 8).
- **Doublons** : les propositions identiques après normalisation (majuscules, accents, ponctuation, article initial) n'en font qu'une, avec tous leurs auteurs ; le texte affiché est celui de la première arrivée. Une proposition identique à un leurre remplace ce leurre et reste celle du joueur.
- **Leurres** : on vise 6 choix au total. Leurres utilisés = max(0, 6 − (1 + nombre de propositions distinctes)), dans la limite des leurres de la question, tirés au hasard. Garantie : chaque joueur a au moins **3 choix votables** hors sa propre proposition ; sinon, d'autres leurres sont ajoutés tant qu'il en reste. Un bluff identique ou trop proche d'un leurre (même comparaison que pour la vraie réponse) retire ce leurre et garde le bluff du joueur : jamais deux choix quasi identiques ; un autre leurre complète s'il en reste.
- Les choix sont publiés sans auteur ni type. Chaque auteur sait seulement lequel est le sien (grisé, « Ta proposition ») : il ne peut pas voter pour lui.
- **Fin du vote, sans minuteur** (les joueurs ont le temps de lire jusqu'à 20 propositions) :
  - automatiquement, 2 s après le dernier vote, quand tous les joueurs **connectés** ont voté ;
  - ou quand l'hôte appuie sur « Clore le vote » sur son téléphone, avec une confirmation s'il manque des votes (« N joueurs n'ont pas voté. Clore quand même ? ») ; ceux qui n'ont pas voté n'ont pas de vote (mêmes points que sans vote).
  - Compte affiché à la place du minuteur, sur la TV et les téléphones : « X/Y ont voté ». Attendus (Y) : les joueurs connectés, plus ceux qui ont déjà voté. L'hôte voit aussi qui n'a pas encore voté. Ni tic-tac ni buzzer.
  - **Un joueur déconnecté ne bloque jamais** : un joueur déconnecté qui n'a pas voté n'est pas attendu ; si le dernier qui n'avait pas voté se déconnecte, le vote se termine aussitôt. S'il revient avant la fin, il est de nouveau attendu et peut voter. Un joueur parti après son vote reste compté. Si personne n'est connecté ni n'a voté, seul « Clore le vote » fait avancer. Coupure brutale d'un téléphone : le serveur peut mettre jusqu'à environ une minute à la constater ; l'hôte peut clore le vote sans attendre. L'hôte qui joue est attendu comme les autres.
  - Pause pendant le vote : la reprise revient au vote, toujours sans minuteur.

**Points.** 500 pour un vote sur la vraie réponse ; 750 **par joueur piégé** pour chaque auteur de la proposition choisie (sans partage entre auteurs fusionnés). Un leurre ne rapporte rien à personne. Pas de bonus de rapidité. Un joueur qui n'a pas voté garde ses points de piège.

**Révélation (TV, B5).** Les fausses propositions se retournent l'une après l'autre, d'autant plus vite qu'elles sont nombreuses (N fausses propositions : 2 s chacune jusqu'à N = 6 ; 0,4 s à partir de N = 12 ; entre les deux, de plus en plus vite ; jamais plus de 12 s de cartes en tout ; puis 4 s pour la vraie réponse : `bluffRevealStepMs`), chacune avec son auteur (« écrite par Loann ») ou « Leurre », et ses votants (6 avatars au plus, puis « +N ») ; puis la vraie réponse en tête, en vert, avec ses votants. Pas de résumé des points sur la TV : ils sont sur les téléphones, puis au classement. Au-delà de 8 choix, seuls les 8 derniers retournés restent à l'écran ; à la vraie réponse, on montre la vraie réponse et les propositions qui ont reçu des votes, les plus votées d'abord, et « + N autres propositions sans vote ».

**Mise en page TV.** Pas de pastille de type de jeu (« BLUFF ») : la place va à l'énoncé et aux propositions. Écriture : l'énoncé, « Inventez une fausse réponse sur votre téléphone ! » et les avatars qui s'allument quand une proposition est acceptée. Vote : les choix en cartes lettrées, en une colonne (3 phrases longues au plus), deux ou trois, avec une seule taille de texte pour tous : la plus grande dont la hauteur estimée tient à l'écran (`shared/bluffLayout.ts`), puis réduite au besoin par la TV (mesure réelle) pour que la liste entière tienne, sans défilement ni coupure. Si elle ne tient qu'en libérant de la place, l'écran est « serré » : question réduite, sans consigne au vote, sans les étapes à la révélation. Pendant le vote, plus d'avatars : une fine barre de progression des votes (le compte « X/Y ont voté » est en haut). 21 phrases de 100 caractères : trois colonnes, texte d'environ 23 px en 1080p et 15 px en 720p. Écriture : la consigne reste dans son cadre, qui suit son texte ; la barre des joueurs rétrécit d'abord, puis la consigne, jamais la question. Révélation : rien à la place de « En attente de l'hôte pour la suite… » tant que les cartes se retournent. Téléphone (B3) : « Bien vu ! » ou « Piégé ! », les points, la vraie réponse, et qui sa proposition a piégé.

**Téléphone (B1 à B3).** Écriture : la question (seulement sans TV présente), le champ sur plusieurs lignes avec son compteur, ENVOYER ; après un refus, le texte reste dans le champ, avec le motif du refus (sans compteur d'essais) ; « Vérification de ta proposition… » tant que l'hôte n'a pas jugé. Attente : « Proposition envoyée », la proposition rappelée, les avatars des joueurs qui ont fini (ou « Plus d'essai » après trois refus). Vote : la question (seulement sans TV présente) et les choix lettrés, le sien grisé en pointillés avec « Ta proposition » ; un appui sélectionne, « Je vote pour celle-ci » envoie ; puis « Vote envoyé ». Révélation : « Bien vu ! » (vraie réponse), « Piégé ! » ou « Pas de vote », les points de la question, une phrase d'explication, la vraie réponse, puis qui sa proposition a piégé. L'hôte inscrit joue avec les mêmes écrans.

**TV présente.** Chaque TV ouverte sur la partie (Cast ou plan B) écrit sa présence dans `sessions/{code}/tvPresence/{uid}` (champ public ; seule la TV écrit son propre nœud, ni l'hôte ni un joueur inscrit ne peuvent s'y déclarer), retirée par le serveur à sa déconnexion. Quand au moins une TV est présente, les téléphones n'affichent pas l'énoncé pendant l'écriture et le vote du Bluff : on le lit sur la TV, le téléphone garde la consigne (« Invente une fausse réponse », « Quelle est la vraie réponse ? », sans pastille de type de jeu), le champ ou les choix, le minuteur (ou « X/Y ont voté ») et le bouton. Dans le doute (champ absent, partie ancienne, TV en cours de connexion), l'énoncé reste affiché. Les autres types de partie ne changent pas.

**Catalogue et réglages.** Catalogue du Bluff (maquette BL4, octobre 2026) : recherche « Chercher parmi N quiz », ligne « Surprends-moi » (3 quiz tirés au hasard, d'abord ceux pas encore joués sur ce téléphone), puces des catégories qui ont du contenu (parmi les 8 thèmes) avec « Tout », « Trier » (Populaires : Top 10 manuel puis les plus récents ; Nouveaux ; A–Z ; Nombre de questions, du plus petit au plus grand), puis la liste avec « + ». Un quiz touché entre dans « Mon mélange » (ligne surlignée, coche cyan) ; pas de bloc de pastilles : le résumé « N quiz · X questions » est dans la barre du bas « Nombre de questions » (10 / 15 / 20, options impossibles grisées avec la raison), avec un lien « Voir » vers une feuille (croix pour retirer un quiz, « Tout vider ») ; « Continuer » (grisé sans quiz) ouvre la fiche de la partie, tirée dans les quiz du mélange (section 6.1). Les titres n'ont pas de préfixe « Bluff : ». Feuille des réglages d'un Bluff : ni mode de réponse, ni Contrôle, ni Rapidité ; Groupe, Pas à pas et Suspense disponibles. Résumé : « Bluff · … ».

**Options.**
- **Rapidité** : sans effet en Bluff (masquée, toujours désactivée).
- **Contrôle** : désactivé en Bluff (masqué).
- **Groupe** : points individuels, puis moyenne d'équipe comme d'habitude (section 6.4).
- **Pas à pas, Suspense** : comme d'habitude.

**Cas limites.**
- **2 joueurs** : vraie réponse, 2 propositions et jusqu'à 3 leurres (6 choix si la question en a 3).
- **Un joueur n'écrit rien** (ou épuise ses essais) : pas de proposition à lui ; il vote quand même ; les leurres complètent.
- **Personne n'écrit** : vraie réponse et tous les leurres (au moins 3 choix).
- **Tous écrivent la même chose** : un seul choix avec tous comme auteurs, qu'aucun ne peut voter ; vraie réponse et leurres (au moins 3 choix votables chacun).
- **Beaucoup de joueurs** (jusqu'à 20, la limite générale) : plus de leurre ; autant de choix que de propositions distinctes, plus la vraie réponse ; révélation plus longue (2 s par fausse proposition).
- **Déconnexion pendant l'écriture** : une proposition acceptée reste en jeu et rapporte à son auteur. **Pendant le vote** : pas de vote, mais les points de piège restent ; le joueur n'est plus attendu (voir « Fin du vote »).
- **Autre écriture de la vraie réponse** (« Landlords Game ») : refusée comme la vraie réponse. **Un mot de la vraie réponse seul** (« Game ») : accepté.

**Sécurité.** La vraie réponse n'est jamais publiée désignée avant la révélation : pendant le vote, elle n'est qu'un texte parmi d'autres, à une place tirée au hasard. Propositions, verdicts, auteurs, votes et points sont réservés à l'hôte, sauf ce qui concerne le joueur lui-même (section 7). Même limite qu'ailleurs : le catalogue `questions/` reste lisible par tout utilisateur connecté.

## 17. Son

**En cours** : lot 1 (moteur audio de la TV, réglages de l'hôte, y compris dans le salon, test sur la box), lot 2 et lot 2 bis (tous les effets de la TV), lot 3 (musiques de la TV) codés ; lot 4 (téléphones) et son de série à venir. Liste des sons, déclencheurs et volumes : `docs/sons.md` ; sources et licences des musiques : `docs/sons-licences.md`.

**Principe.** La TV anime la soirée : musiques d'ambiance en boucle et effets sonores. Les téléphones des joueurs peuvent jouer quelques effets discrets, désactivés par défaut. Aucun envoi supplémentaire de l'hôte : la TV déduit chaque son de l'état de la partie qu'elle reçoit déjà, sauf les réglages du son.

**Réglages de l'hôte.** Interrupteurs Musique et Effets, et volume général en cinq crans (20 à 100, 60 par défaut). Réglés dans la feuille des réglages avant la partie, et à tout moment dans le panneau des contrôles de l'hôte. Mémorisés sur le téléphone de l'hôte (repris à chaque nouvelle partie) et publiés dans `sessions/{code}/sound` (`music`, `effects`, `volume`), écrit par l'hôte seul, lisible par tous ; la TV les applique aussitôt. Partie sans ce champ (créée avant) : musique et effets activés, volume 60.

**Canaux de la TV.** Un seul moteur Web Audio : canal musique (35 % du volume général) et canal effets (80 %). Effets synthétisés dans le code, sans fichier ; 6 effets au plus en même temps ; un même effet pas plus d'une fois toutes les 150 ms. **Ducking** : un effet important baisse la musique à 30 % en 150 ms, puis elle remonte en 600 ms. L'extrait d'un blind test garde son propre lecteur.

**Musique, chrono et extrait.** Jamais deux sources en même temps, jamais de coupure sèche (fondus) :
- Salon, tirage des équipes, 3-2-1 du début de partie : musique d'attente (boucle). 3-2-1 entre deux questions (Pas à pas) : la musique en cours continue.
- Question, révélation et classement d'un quiz à choix multiples : musique de jeu (boucle, volume bas), sans interruption d'une phase à l'autre. Question, révélation et classement en saisie libre (Contrôle compris) : musique d'écriture (boucle).
- Bluff : musique d'écriture, puis musique du vote (boucles), qui continue pendant la révélation et le classement.
- Classement entre les questions : pas de jingle ; seuls ses effets (lignes, glissement) passent par-dessus la musique, avec le ducking habituel. Écran de fin : la musique de fin démarre à l'arrivée du podium (en Suspense, après le roulement de tambour), puis boucle sans coupure audible tant que l'écran est affiché, sous les effets (ducking) ; « Changer de jeu » l'éteint par un fondu de 600 ms (la musique du salon prend le relais), et elle s'éteint en fondu quand la partie est quittée.
- Passage d'une musique à l'autre : fondu enchaîné de 800 ms ; une même musique d'une phase à l'autre continue sans reprendre au début.
- Blind test : aucune musique pendant la question (l'extrait joue seul). La musique de jeu revient en fondu dès l'affichage de la bonne réponse (début de la révélation) et continue au classement. Elle se tait par un fondu de 300 ms qui se termine avant l'extrait suivant : à la fin du 3-2-1 (début de partie, et avant chaque question en Pas à pas), du classement, ou de la révélation en Suspense. Musique d'attente au salon, musique de fin inchangée.
- Jingle entamé depuis plus de 1,5 s quand la TV s'ouvre : pas joué.
- Fichiers et durées : `docs/sons.md`.
- Chrono : tic discret pendant les 5 dernières secondes, puis buzzer, en quiz classique et à l'écriture du Bluff (le vote n'a pas de minuteur) ; rien en blind test (l'extrait qui s'arrête fait office de signal) ; pas de buzzer si tout le monde a déjà répondu.
- Pause : la musique en cours s'arrête par un fondu de 300 ms en gardant sa position, et la musique d'attente joue en boucle pendant toute la pause ; à la reprise, fondu enchaîné de 600 ms et la musique repart là où elle s'était arrêtée. Le chrono et l'extrait s'arrêtent ; en blind test, la musique d'attente joue de même pendant la pause. Une pause pendant la musique d'attente ne change rien.

**Déclenchement.** Chaque son est déduit par comparaison de l'état précédent et du nouvel état (`shared/sound.ts`). Le premier état reçu (TV ouverte ou reconnectée en pleine partie) ne joue aucun son ; un changement de phase ne sonne que si elle a commencé il y a moins de 2 s. **Fin de partie en Suspense** : la TV affiche « Et le grand gagnant est… » (« Et l'équipe gagnante est… » en Groupe) pendant le roulement de tambour (3 s), puis le podium avec le tada ; une TV ouverte après ces 3 s affiche directement le podium. Les téléphones attendent aussi ces 3 s (« Et le grand gagnant est… Regarde la TV ! ») avant le classement final, pour ne rien révéler avant la TV. **Bonne ou mauvaise réponse** (écran commun) : fanfare si au moins un joueur a trouvé, « raté » si personne n'a trouvé.

**Démarrage du son.** Mode Cast : la box doit jouer sans geste (à vérifier sur la box pour Web Audio, comme pour l'extrait). Plan B (navigateur d'un PC) : bandeau « Cliquez sur cet écran pour activer le son » tant que le navigateur n'a pas autorisé le son, dès que musique ou effets sont activés.

**Musiques.** Fichiers fournis par le développeur (OGG Vorbis de préférence ; AAC possible avec ses points de boucle), boucles sans coupure, moins de 1,5 Mo chacune et 5 Mo en tout. Jamais versionnées (dépôt public) : déposées dans `receiver/public/music/` avant le déploiement de la TV. Une fois déployées, elles sont téléchargeables depuis le site public de la TV : leur licence doit autoriser la diffusion sur le web. Fichier absent ou illisible : silence. En développement, une boucle de remplacement synthétisée. Le build de la TV avertit (sans bloquer) : piste absente, fichier de plus de 1,5 Mo, total de plus de 5 Mo, fichier inattendu dans le dossier (il serait publié).

**Chargement et mémoire de la TV.** Rien n'est chargé avant le premier affichage ; les pistes du mode de jeu sont téléchargées puis décodées une par une en arrière-plan. Chaque piste est décodée en mono à 32 kHz (une piste décodée occupe 4 octets par échantillon : `Salon_music`, 137 s, environ 17 Mo au lieu de 50 en stéréo 48 kHz) ; les pistes décodées ne dépassent pas 32 Mo, les moins récemment utilisées sont libérées au-delà (le fichier compressé reste en mémoire pour les redécoder). Une partie de choix multiples occupe environ 23 Mo, une partie de Bluff environ 26 Mo. À vérifier sur la box : si c'est encore trop, baisser la fréquence (24 kHz) ou le budget.

**Arrivée du classement et du podium (TV).** Classement entre les questions : les lignes arrivent de la dernière à la première (à 400 ms, puis toutes les 250 ms), chacune avec une note de plus en plus aiguë. Fin de partie : le 3e, le 2e, puis le 1er arrivent sur le podium à 0,8 s d'écart, chacun avec son son, le 1er avec le tada, les applaudissements et les confettis ; en Suspense, après le roulement de tambour. Calendrier commun à l'écran et aux sons (`shared/rankingTimeline.ts`).

**Fin de partie : la danse (TV).** Une fois le 1er posé sur le podium (0,5 s après son arrivée ; en Suspense, après le roulement), les avatars dansent selon leur rang, en boucle, au même rythme (0,9 s) : le 1er saute le plus haut, avec un écrasement à la réception et une couronne dessinée (formes, sans emoji) qui rebondit avec lui, le 2e moins, le 3e encore moins, avec un balancement de ±4° décalé ; les marches pulsent légèrement ; un projecteur doux (dégradé radial) pulse derrière le 1er. Dans la liste, le rebond diminue avec le rang (fort, doux, puis balancement lent pour les derniers). Confettis : la salve de l'arrivée du 1er, puis une pluie légère et continue de 18 pièces recyclées (30 confettis au plus à l'écran), dans les marges latérales. Groupe : les symboles d'équipe dansent selon le rang de l'équipe, les avatars des membres de l'équipe gagnante sautent sous son symbole, projecteur sur l'équipe gagnante. Box : animations CSS sur transform et opacity seulement, 55 éléments animés au plus à 20 joueurs, will-change sur les trois avatars du podium ; tout s'arrête avec l'écran (Changer de jeu, retour au salon).

**Autres moments sonores (TV).** « GO » à la première question de la partie (à la place du son de question) ; départ d'un joueur du salon ; Contrôle : un son quand la validation commence, un « validé » quand les résultats sont publiés, suivi de la fanfare ou du « raté » ; Changer de jeu : retour au salon. Équipes validées : « Valider les équipes » (équipes complètes) publie `teamsValidatedAt` (écrit par l'hôte, lisible par tous), la TV joue un « verrouillage » lumineux, distinct du gong du tirage.

**Téléphones (lot 4).** Sons **activés par défaut, très discrets**, avec un interrupteur sur l'écran de saisie du pseudo et en jeu (gardé sur le téléphone) ; sur iPhone, rien ne sort en mode silencieux. Sons : bienvenue (pseudo et avatar validés), clic d'envoi (réponse, proposition de Bluff), proposition envoyée, refus, vote envoyé, « Bien vu ! », « Piégé ! », avec une légère vibration (Android ; Safari ne vibre pas). Aucun son de téléphone pendant un blind test. L'hôte (app Android) : vibration seule, sans dépendance.

## 18. Série

Chaque joueur a une **série** : le nombre de bonnes réponses d'affilée. Elle est individuelle, même en Groupe (l'équipe n'a pas de série).

**Règle (à chaque fin de question, avec le résultat).**
- Bonne réponse : +1. Mauvaise réponse : retour à 0.
- Quiz (choix multiples, Réponse libre) : la correction automatique.
- Contrôle : la correction validée par l'hôte (rien ne bouge pendant la validation).
- Blind test « titre et artiste » : à moitié juste (titre **ou** artiste), la série ne bouge pas.
- Bluff : voter pour la vraie réponse = +1 ; voter pour un bluff ou un leurre = 0 ; piéger d'autres joueurs ne compte pas (des points, mais pas de série).
- Pas de réponse (temps écoulé, question passée par l'hôte, pas de vote en Bluff) : 0 si le joueur est connecté à la fin de la question. Déconnecté à ce moment-là : sa série ne bouge pas, il la retrouve à son retour.
- Arrivée en cours de partie : part de 0. Changer de jeu : toutes les séries repartent de 0.
- Plafond technique : 50, le nombre maximal de questions d'une partie (règles de la base).

**Données.** `players/{id}/streak` (entier de 0 à 50, absent = 0), écrit par l'hôte seul, dans le même update que les points de la révélation (`nextStreak`, `shared/streak.ts`) ; lisible par la TV et les joueurs comme le reste de `players`. Changer de jeu la supprime.

**TV.** À partir de 3 : badge flamme (goutte rose, goutte or dedans, le nombre à l'encre ; formes CSS) au coin de l'avatar, dans le classement intermédiaire seulement : podium et lignes 4 et 5 ; en Groupe, à côté du meilleur joueur de chaque équipe. Jamais sur l'écran de fin. Il apparaît juste après sa ligne. Son : un joueur qui vient de répondre juste atteint tout juste 3 (`streak`) ou 5 (`streakBig`, plus fort, l'emporte) ; une fois par question, 1,2 s après le son du résultat (fanfare ; « validé » + 500 ms en Contrôle ; vraie réponse au Bluff) ; avec ducking ; jamais pendant une pause (sons programmés annulés) ni pendant l'extrait d'un blind test (la révélation vient après). Suspense : aucun badge (pas de classement intermédiaire, et l'ordre des séries trahirait le classement caché), mais le son joue : il ne dit ni qui ni quel rang.

Sous le classement intermédiaire, ligne « Aussi en série : 🐯 Max 4 · 🐧 Noé 3 · +2 » : séries de 3 et plus des joueurs absents du classement affiché (au-delà de la 5e place ; en Groupe, hors meilleurs joueurs), la plus longue d'abord, 3 au plus ; jamais en Suspense ni sur l'écran de fin.

**Téléphone.** Sur l'écran de résultat (joueurs et hôte qui joue, quiz et Bluff), après une bonne réponse et à partir de 3 : badge flamme avec le nombre et « Série de 4 ! », sans son. Rien après une réponse à moitié juste (la série n'a pas grandi). Aussi en Suspense : sa propre série ne dit rien de son rang.

## 19. Gribouille

Nom affiché : « Gribouille » (« Doodle » en anglais sur le site), anciennement « Dessine-moi » (octobre 2026). Identifiants techniques inchangés : type de jeu et mode `draw`, quiz `dessine-moi`, chemins de la base, noms de fichiers et de composants.

Plan et décisions : `docs/plan-dessine-moi.md`. Un joueur dessine un mot secret sur son téléphone (site des joueurs), la TV montre le dessin en direct, les autres devinent en tapant le mot.

**Partie.** 4, 6 ou 8 manches (8 par défaut ; réglage au lot 7), toujours jouées en entier. Les dessinateurs dessinent à tour de rôle, dans un ordre tiré au lancement, plusieurs fois si besoin (écart d'une manche au plus entre deux joueurs) ; en Groupe, les équipes à tour de rôle (écart d'une manche au plus, par exemple 3/3/2 avec 3 équipes et 8 manches), et dans chaque équipe ses joueurs à tour de rôle. L'hôte qui joue (« Je joue aussi ») dessine à son tour comme les autres joueurs (lot C, dessin dans l'app avec react-native-svg) ; l'hôte qui ne joue pas ne dessine jamais. Partie à deux (l'hôte qui joue et un joueur) : ils dessinent chacun leur tour (il faut 2 joueurs pour lancer : il y a donc toujours au moins deux dessinateurs ; l'option de développement « Un seul dessinateur » reste pour les essais). Écran du dessinateur : portrait (maquette E1) ou paysage (E2) selon l'orientation du téléphone ; le reste de l'app reste en portrait. TV obligatoire. Manche de 75 s, puis la réponse (le mot, le dessin final, les points), puis le classement, comme les autres jeux. La série (flamme) n'est pas comptée.

**Mots.** Liste de 619 mots en 12 catégories (`shared/drawWords.ts`, relecture `docs/relecture-dessine-moi.md`), chacun avec un niveau de difficulté à dessiner et ses vrais synonymes acceptés. Mots d'une partie tirés au hasard : pour 8 manches, 4 faciles, 3 moyens, 1 difficile (4 ou 6 manches : sans difficile), la première manche toujours facile.

**Dessinateur.** Voit son mot en grand (masquable d'un tap sur l'œil, réaffiché à chaque manche), la catégorie et le temps restant ; peut changer de mot une seule fois, et seulement avant son premier trait (mot de remplacement tiré au hasard, de même niveau, jamais un mot déjà prévu dans la partie ; aucun son). Ni lettres ni chiffres (consigne). Déconnecté à la fin de la manche : manche annulée, sans points pour personne.

**Mots.** Tirés vraiment au hasard au salon (jamais déduits du code de la salle : « Changer de jeu » garde ce code), mémorisés dans la partie pour l'hôte seul (`questionRefs`, relance de l'app). Le téléphone de l'hôte garde les 200 derniers mots tirés (environ 25 parties) et les évite tant qu'il reste assez d'autres mots, puis reprend les plus anciens ; « Changer de mot » les évite aussi.

**Devineurs.** Tous les joueurs connectés sauf le dessinateur ; en Groupe, seulement les joueurs de l'équipe du dessinateur (les autres regardent). Un champ de réponse : 30 essais par manche au plus (limite anti-abus, jamais affichée), 1,5 s au moins entre deux essais. Indice affiché : « Objet – 10 lettres ». Après chaque essai : « Pas ça… », « Tu es proche ! » ou « Trouvé ! ». Une fois trouvé, plus d'essai.

**Jugement (par l'hôte).** Contre le mot et ses synonymes acceptés. Sans casse, sans accents, sans article initial, sans pluriel (s ou x final) : juste si identique, ou à une faute près (lettre en trop, en moins, changée, ou deux lettres inversées) pour un mot de 5 lettres et plus. « Proche » : deux fautes, ou le début du mot (au moins 3 lettres). Un essai qui est exactement un autre mot de la liste (ou l'un de ses synonymes) n'a droit à aucune tolérance : « gâteau » est faux pour « bateau » (le début du mot reste « proche »). Les propositions ne sont jamais montrées sur la TV ni aux autres joueurs.

**Points.** Devineur qui trouve : 1 000 tout de suite, puis 1 000 − 800 × (temps écoulé ÷ (durée − 1 s)), soit exactement 200 pendant la dernière seconde. Dessinateur : 1 000 × (devineurs qui ont trouvé ÷ devineurs de la manche), arrondi ; 3 sur 5 : 600 ; personne : 0. Devineurs de la manche : les joueurs connectés à la fin de la manche, plus ceux qui ont trouvé puis sont partis ; un joueur parti ou déconnecté sans avoir trouvé n'est pas compté ; en Groupe, seulement l'équipe du dessinateur. En Groupe, score d'équipe = moyenne des points de ses joueurs présents, manche par manche, comme les autres jeux : seule l'équipe du dessinateur marque dans sa manche, les autres équipes marquent 0 et leurs joueurs voient « Manche de l'équipe X ».

**Fin de manche.** 2 s après que tous les devineurs connectés ont trouvé, ou à la fin du chrono. L'hôte peut annuler la manche (contrôles) : réponse affichée « Manche annulée », aucun point.

**TV.** Le dessin en grand, « Léa dessine ! », la catégorie et le nombre de lettres, le chrono ; bandeau « Tom a trouvé ! » à chaque joueur qui trouve, « N/M ont trouvé » ; en Groupe, « L'équipe X devine ». Dessin rejoué lissé : chaque paquet affiché 500 ms après son arrivée, le trait avance en continu, traits en courbes (coins francs gardés). Sons : « pop » quand un devineur trouve, « tous » quand tous ont trouvé, puis fanfare (quelqu'un a trouvé) ou « raté ». Jamais le mot avant la réponse, jamais une proposition.

**Données.** `drawTurn` (public : dessinateur, manche, nombre de lettres, catégorie), `drawing` (public : paquets du dessin), `drawFound/{uid}` (public : heure à laquelle le joueur a trouvé), `drawSecret` (mot : hôte et dessinateur), `drawGuess/{uid}` (dernier essai : hôte seulement), `drawHint/{uid}` (verdict du dernier essai : ce joueur seulement), `drawWordChange` (demande du dessinateur), `drawPoints/{manche}/{uid}` (hôte). Effacés à chaque manche (sauf `drawPoints`, effacé au lancement et à Changer de jeu).

**Disponibilité.** Interrupteur à distance `config/drawEnabled` (console Firebase) : absent ou true, jeu ouvert ; false, tuile « Bientôt ».

## 20. Badges (version 1.1)

**Principe.** Trophées gardés sur le téléphone seulement (pas de compte, rien dans la base, aucune règle de sécurité ni statistique anonyme changée). Désinstaller l'app ou effacer ses données les efface. Pas de badges pour les joueurs du site web. Logique pure : `shared/badges.ts` (catalogue, compteurs, déblocages) et `shared/badgeTracking.ts` (suivi d'une partie depuis la session publique).

**Partie comptée.** Seulement une partie **terminée** : ce téléphone a vu la révélation de la dernière question (ou manche), puis l'écran de fin. « Terminer la partie » avant la dernière révélation, une partie quittée ou abandonnée n'apportent rien et ne touchent pas à la série. Chaque partie compte une seule fois (identifiant : code et heure serveur de la fin ; même code après « Changer de jeu » : autre partie).

**Qui compte quoi.** Le joueur (l'hôte qui joue compris) : tout. L'hôte qui ne joue pas (organisateur) : Parties jouées, Joueurs réunis, Touche-à-tout et Fidèle seulement.

**Victoire.** Premier du classement final, égalité comprise ; en Groupe, mon équipe première, égalité comprise. Défaite : sinon.

**Catalogue (39 badges).** Trois paliers :
- Parties jouées 5 / 20 / 100 ; Parties gagnées 5 / 20 / 100 ; Parties perdues 5 / 20 / 100.
- Joueurs réunis : une partie terminée à 5 / 10 / 15 joueurs ou plus (tous les joueurs inscrits, l'hôte s'il joue).
- Série de victoires : 3 / 5 / 10 d'affilée (une défaite remet à zéro ; meilleure série gardée).
- Fidèle : parties terminées 3 / 7 / 30 jours différents (date locale du téléphone).
- Touche-à-tout : 1 / 10 / 50 parties terminées de chacun des jeux ouverts (lus dans la config au moment de compter). Un badge débloqué le reste quand un jeu ouvre ; le nouveau jeu compte pour les paliers suivants. Aucun texte ne nomme les jeux.
- Marathon : une partie de Quiz terminée de 10 / 20 / 30 questions ou plus (Quiz seulement).
- Rapide comme l'éclair : une bonne réponse en moins de 5 s / 3 s / 2 s, au Quiz et au Blind test (choix multiples et réponse libre), mesurée sur le téléphone de l'affichage de la question au dernier appui qui envoie la réponse (en mémoire : une app relancée en pleine question ne mesure rien).
- Menteur ultime (Bluff) : 10 / 30 / 100 joueurs piégés en tout par mes fausses réponses (votants de ma proposition, `reveal.stats.bluffChoices`).
- Artiste (Gribouille) : 10 / 30 / 100 devineurs en tout ont trouvé mes dessins (manche annulée : 0).

Badges uniques :
- Sans faute : partie de Quiz d'au moins 10 questions, toutes entièrement justes (moitié juste ou sans réponse : non ; Contrôle : correction de l'hôte ; révélation manquée : non).
- Comeback : au moins 3 joueurs, hors Groupe ; dernier à la moitié (révélation de la question ⌈n/2⌉ : score le plus bas, égalité comprise, et strictement sous le meilleur), puis victoire.
- Noël : partie terminée le 24 ou le 25 décembre ; Réveillon : le 31 décembre ou le 1er janvier (date locale du téléphone).
- Partager l'app : débloqué à l'ouverture de la fenêtre de partage (lien du site vitrine). Noter l'app : débloqué à l'ouverture de la fiche du store ; si le lien ne s'ouvre pas, rien (ni message ni badge). Déclaratifs.

**Affichage.** À la fin d'une partie, une notification discrète pour chaque badge débloqué, sans bloquer l'écran. Écran « Mes badges » : d'après les maquettes (à venir). Trophée de l'accueil : pastille du nombre de badges débloqués pas encore vus, effacée à l'ouverture de « Mes badges », de retour au prochain badge débloqué (liste des badges vus gardée avec les badges, sur le téléphone).

## 21. Mise à jour disponible (app)

**Principe.** Prévenir l'hôte qui a une ancienne version de l'app, sans jamais gêner une partie. Procédure pour le développeur : `docs/mises-a-jour.md`.

**Source de vérité.** `config/appVersion/android` et `config/appVersion/ios`, modifiés dans la console Firebase seulement (aucune règle d'écriture : tout client est refusé ; lecture par tout utilisateur connecté, comme le reste de `config/`). Champs : `latest` (dernière version publiée), `minimum` (plus ancienne version encore acceptée), `storeUrl` (fiche du store), `enabled` (false ou absent : rien sur cette plateforme ; iOS reste à false tant que la fiche App Store n'est pas publique).

**Version comparée.** La version de l'app (`version` d'`app.json`, lue par `Constants.expoConfig.version`), comparée nombre par nombre (1.10.0 est plus récente que 1.9.0 ; 1.1 vaut 1.1.0). **Toute mise à jour publiée sur un store doit changer ce numéro**, même un correctif (1.1.0 devient 1.1.1) : sinon elle n'est pas détectée. Le versionCode Android et le numéro de build iOS ne comptent pas (gérés par EAS, indépendants de ce numéro).

**Deux niveaux.**
- Version inférieure à `latest` : feuille « Une mise à jour est disponible », « Mettre à jour » et « Plus tard ». Au plus une fois par jour (date locale du téléphone) et trois fois au plus pour une même valeur de `latest` ; une nouvelle valeur remet le compte à zéro (gardé sur le téléphone).
- Version inférieure à `minimum` : écran « Mets à jour Quiz'in pour continuer à jouer » à la place de l'accueil, avec seulement « Mettre à jour ». Réservé à un changement du protocole de partie (une ancienne app ne pourrait plus jouer avec les nouvelles) : elle ne peut alors plus créer, reprendre ni rejoindre de partie depuis l'accueil. Jamais pour pousser une mise à jour, jamais à une version qui n'est pas déjà en ligne sur le store.

**Où et quand.** Une seule lecture par lancement de l'app, à l'accueil, sans retarder son affichage (la feuille ou l'écran apparaît une fois la lecture faite). Jamais pendant une partie, au salon, à l'écran de fin ni en mode salon (Changer de jeu) ; une partie en cours n'est jamais interrompue. Jamais sur le site des joueurs (toujours à jour).

**Sûreté.** Lecture impossible, hors ligne ou au-delà de 5 s : rien, aucun blocage. Valeurs invalides ignorées (rien n'est affiché) : version mal écrite, `minimum` supérieure à `latest`, `storeUrl` hors de `https://play.google.com/` (Android) et `https://apps.apple.com/` (iOS).

**Liens.** Android : `market://details?id=com.herocorp.quizin`, puis `storeUrl` en secours ; iOS : `storeUrl`. Si aucun ne s'ouvre : « Ouvre le Play Store et cherche Quiz'in. » (ou l'App Store), jamais d'impasse.

**Données.** Aucune donnée personnelle collectée : seule la date et le nombre des rappels restent sur le téléphone (Data safety et politique de confidentialité inchangées).

## 22. Tutoriel d'accueil (app)

**Principe.** À la première ouverture de l'app, cinq écrans courts et animés montrent comment lancer une partie : choisir le jeu, choisir son quiz, configurer son quiz, afficher sur la TV, faire rejoindre les autres. On peut passer à tout moment. Jamais sur le site des joueurs.

**Quand.** Après l'écran de démarrage, à la place de l'accueil, si la version enregistrée sur le téléphone est absente ou inférieure à `ONBOARDING_VERSION` (`shared/onboarding.ts`). Enregistrée à la fin (« C'est parti ! ») ou par « Passer » ; app fermée au milieu : le tutoriel revient. Monter cette version le réaffiche à tout le monde.

**Utilisateurs d'avant le tutoriel.** Sans indicateur, mais avec des badges, des quiz ou questions joués ou une partie gardée sur le téléphone : considérés comme ayant vu la version 1, indicateur écrit une fois. Une installation sans aucune partie voit le tutoriel.

**Revoir.** « Revoir le tutoriel » dans « À propos et crédits », sous « Partager Quiz'in », sans changer l'indicateur. « C'est parti ! », « Passer » ou le retour d'Android depuis la première étape ramènent à cet écran, pas à l'accueil.

**Contenu.** Répliques figées des écrans, données fictives : aucun réglage réel changé, aucune donnée de partie, aucun appel réseau, ni Cast ni Firebase pendant le tutoriel (il se suit hors ligne). Étape 3 en quatre temps qui s'enchaînent en boucle (fiche, feuille des réglages, « Terminé », « Choisir ce quiz »), avec « Suivant » actif à tout moment ; la bascule sur « Réponse libre » reste dans cet écran. « Réduire les animations » : tout est statique, et le premier temps seul à l'étape 3. Indicateur illisible ou impossible à écrire : l'accès à l'app n'est jamais bloqué.

**Copie figée du catalogue.** L'étape 2 affiche une copie du catalogue Quiz (`components/onboarding/catalogData.ts`) et met en avant « Châteaux et chevaliers » (quiz `moyen-age`), repris par la fiche de l'étape 3. Elle n'a pas à suivre chaque ajout de quiz, mais **elle est à mettre à jour si « Châteaux et chevaliers » est renommé**.

**Données.** Seule la version vue reste sur le téléphone ; aucune statistique.

## 23. Blur

Spécifié en décembre 2026. Moteur, points, écrans de la TV, téléphones et accueil codés, rien de publié. Plan, mesures sur la box et étapes : `docs/plan-dezoom.md`. « Blur » est seulement le nom de ce jeu dans Quiz'in, écrit à un seul endroit du code (`shared/zoom.ts`) pour pouvoir changer avant la sortie. Identifiant technique : `zoom`.

**Principe.** Une image apparaît en très gros plan sur la TV, puis s'éloigne jusqu'à être entière. Question toujours identique : « Qu'est-ce que c'est ? ». Chaque joueur touche l'une des quatre propositions sur son téléphone. Plus il répond tôt, plus il marque de points. Phrase du jeu : « Trouve l'image avant les autres. »

**Périmètre du lancement.** Choix multiple seulement, en solo ou en équipes, 2 à 20 joueurs. Reportés : saisie libre (30 s), badges propres au jeu, images en hauteur, recherche et tris dans le catalogue.

**Partie.** 10 (par défaut), 15 ou 20 images, tirées dans un ou plusieurs des huit thèmes, ou dans « Mélange » (les huit). Images jamais jouées sur le téléphone de l'hôte d'abord, parts égales entre les thèmes choisis (les images en trop vont à des thèmes pris au hasard), jamais deux fois la même image dans une partie.
- Un nombre impossible est grisé, avec la raison. Un seul thème de 10 images : « Ce thème n'a que 10 images. Ajoute un thème pour en jouer 15 ou 20. »
- Si l'hôte retire un thème et que son choix devient impossible, le nombre repasse au plus grand possible à l'écran, avant la création de la partie. Jamais de partie raccourcie en silence, jamais de thème ajouté d'office.

**Déroulé.** Les états de la section 5 : STARTING → QUESTION → REVEAL → SCORES → image suivante, puis END.
- QUESTION dure 20 s. Elle se termine plus tôt, 2 s après la dernière réponse, quand tous les joueurs connectés ont répondu.
- **Un seul essai** par joueur et par image : la première lettre touchée est définitive. Le joueur apprend seulement à la révélation si elle est juste, sinon il renseignerait ses voisins.
- Pas à pas (par défaut), Automatique et Suspense : comme d'habitude (section 5.1). Rapidité et Contrôle sont masqués : les points dépendent déjà du temps, et il n'y a rien à corriger.
- « Passer » : révélation immédiate ; les réponses déjà données gardent leurs points.

**« Annuler l'image ».** Bouton de l'hôte, pour une image illisible ou une erreur. L'image annulée ne rapporte aucun point, ni aux joueurs ni aux équipes. Elle ne compte ni dans les séries ni dans le nombre d'images.
- **Réserve** : le tirage prévoit jusqu'à 2 images de plus, si les thèmes choisis en ont assez. Une image de réserve se joue **à la fin** de la partie : l'image suivante, déjà préparée sur la TV, ne change pas. Sans réserve (un thème seul de 10 images, par exemple), la partie compte une image de moins.
- **Pendant la question** : la réponse s'affiche tout de suite, sans points.
- **Pendant une pause** : la partie reste en pause, puis reprend sur cette réponse.
- **Après la révélation ou au classement** : l'écran reste le même ; points, rangs, équipes et séries reviennent à leur valeur d'avant l'image.
- Possible jusqu'au départ de l'image suivante (3-2-1 compris), une seule fois par image. Après la dernière image, possible tant que sa réponse est affichée.
- Le numéro affiché ne compte pas les images annulées : « Blur 3/10 » reste 3/10 pour l'image suivante. Un joueur dans une ancienne version de l'app verra « 4/11 ».

**Zoom.**
- Départ direct à × 6, sans attente, puis recul régulier à l'œil. L'image est entière à 85 % du temps (17 s) et le reste jusqu'à la fin.
- Grossissement = Z^(1 − avancement), avec avancement = temps ÷ (0,85 × durée), entre 0 et 1. Z est propre à chaque image, de 5 à 6.
- La position dépend de l'heure du serveur : une TV rechargée reprend au bon endroit.
- La fenêtre ne sort jamais de l'image. Cadre de 1 122 × 712 px sur un écran de 1 920 × 1 080, sans bande.
- Technique : deux fichiers de 1 600 px par image, l'image entière et le gros plan, échangés sans que cela se voie (variante 4). Le recul est le jeu : ni le mode allégé de la TV ni « réduire les animations » ne le coupent.
- Un départ immobile de 0,6 s existe en constante du code, éteint et jamais proposé au joueur.

**Points d'un joueur.**

```
bonne réponse : points = arrondi(1000 − 900 × temps ÷ durée), jamais moins de 100
réponse fausse ou absente : 0
```

| Réponse à | 0 s | 2 s | 5 s | 10 s | 15 s | 20 s |
|---|---|---|---|---|---|---|
| Points | 1 000 | 910 | 775 | 550 | 325 | 100 |

- Temps mesuré avec l'heure du serveur, depuis le début de la question.
- **Pause** : l'image est cachée, et le recul reprend où il en était. Les points des réponses données avant la pause sont figés à ce moment-là : une pause n'en fait jamais gagner.

**Points d'une équipe.** Chaque membre a son propre essai et garde ses points individuels. Pour chaque image, l'équipe garde sa meilleure bonne réponse (la plus rapide). Chaque **mauvaise lettre différente** touchée par l'équipe retire 25 % :

```
points de l'équipe = arrondi(points de sa meilleure réponse × (1 − 0,25 × mauvaises lettres différentes))
aucune bonne réponse : 0
```

| Mauvaises lettres différentes | 0 | 1 | 2 | 3 (maximum) |
|---|---|---|---|---|
| Points gardés | 100 % | 75 % | 50 % | 25 % |

- Une même mauvaise lettre touchée par plusieurs coéquipiers compte une fois. L'équipe garde donc au moins 25 %, quel que soit son nombre de joueurs.
- Toutes les mauvaises lettres comptent, même touchées après la bonne réponse. Ne pas répondre n'est pas une erreur.
- Une réponse envoyée compte même si son auteur se déconnecte ensuite.
- Le score de l'équipe est la somme de ses points. Équipes, tirage et lancement : section 6.4.
- Exemples, bonne réponse B :
  - B à 5 s (775), B à 8 s, C à 6 s : 775 × 75 % = **581**.
  - Six joueurs, B à 2 s (910), quatre fois C, une fois D : 910 × 50 % = **455**.
  - A, B, C et D touchés dès le début : 1 000 × 25 % = **250**.
- Limite acceptée : quand personne ne sait, se répartir deux ou trois lettres rapporte 375 points en moyenne, contre 250 pour une seule. À observer pendant l'essai en famille.

**Affichage des points.** Jamais pendant une question, ni sur la TV ni sur les téléphones : ni points gagnés, ni points restants, ni score. Ils n'apparaissent que sur l'écran de résultat du téléphone, au classement et à la fin. La TV n'en montre aucun à la révélation. En Suspense, pas de classement avant la fin, comme d'habitude.

**TV.**
- **Question** : l'image à gauche ; à droite, la question et l'anneau du chrono en secondes, puis les quatre propositions. En bas, les avatars réduits, qui s'allument quand un joueur a répondu, sans dire quoi. En-tête habituel, « Blur 3/10 ».
- **Révélation** : même disposition, l'image entière, la bonne réponse mise en valeur, le nombre de joueurs par proposition et le crédit de l'image. Pas de points ni de confettis. Image annulée : « Image annulée », « Aucun point pour cette image ». Annonce : « Prochaine image dans 3… ».
- **Classement et fin** : écrans actuels. En équipes, « points » remplace « pts de moyenne » et la phrase sur la moyenne disparaît : la TV n'explique pas le calcul.

**Téléphone.**
- **Pendant la question** : « Blur 3/10 », la barre du temps qui rétrécit et les quatre boutons actuels. **Ni secondes ni points** : la barre seule indique le temps. Le lecteur d'écran peut annoncer le temps restant.
- **Après la réponse** : « Réponse envoyée » et le rappel du choix, sans dire si c'est juste.
- **Résultat** : juste ou faux, la bonne réponse, les points gagnés. Jamais de rang.
- **Petit écran ou grande police** : l'écran de résultat se resserre (marges et tailles, jamais le contenu) pour que la bonne réponse reste visible sans défiler.
- **Résultat en équipes** : dans la pièce, « TA RÉPONSE +775 » (score de la réponse du joueur, avant le frein de l'équipe ; il compte dans son score personnel). Dessous : « Pour l'équipe : +581 (1 mauvaise lettre) », « Pour l'équipe : +455 (2 mauvaises lettres) ». Sans mauvaise lettre : « Pour l'équipe : +775 ». Chacun pour soi : « +775 POINTS ». Espace insécable avant les deux-points.
- Limite : un joueur dans une ancienne version de l'app verra encore les secondes. Le site des joueurs est toujours à jour.

**Écriture.** Aucun point médian dans les textes de Blur : un tiret entre deux espaces (« Meilleur joueur Léa - 1480 »). Compteur sans espaces autour de la barre oblique, partout : « Blur 3/10 », « Après l'image 3/10 ».

**Série.** Comptée comme au Quiz (section 18) : bonne réponse, +1 ; mauvaise ou absente, retour à 0.

**Badges.** Seuls comptent les badges communs à tous les jeux (section 20). Blur compte pour « Touche-à-tout » seulement quand le jeu est ouvert (interrupteur à `true` ; illisible ou hors ligne : pas compté). Un badge déjà gagné reste. Les badges réservés au Quiz et au Blind test ne changent pas.

**Fiche de la partie.** « 10 images - environ 6 min », sans nombre de joueurs. Règle du jeu : « L'image se dévoile peu à peu. Plus tu réponds vite, plus tu marques. » À partir de trois thèmes choisis, une pastille par thème, trois au plus puis « +2 ». Avec un ou deux, le titre les nomme déjà ; rien pour « Mélange ».

**Thèmes.** Les huit du lancement portent les noms de ceux du Quiz ; d'autres s'ajoutent par le catalogue, sans mise à jour de l'application (30 au plus : « Mélange » les écrit tous dans la partie). Chaque fiche donne l'icône et la couleur de son thème (`themeIcon`, `themeColor`), choisies parmi celles que l'application contient. Icône inconnue : « ? » sur fond rose.

**TV obligatoire.** Le lancement est refusé sans TV présente. Au salon, « Lancer la partie » reste grisé sans TV, sans texte permanent ; le toucher affiche « Affiche d'abord la partie sur la TV. » pendant 4 secondes. L'image suivante est préparée dès la révélation, la première pendant le salon.
- Image en retard : « L'image arrive… », puis l'image au niveau de zoom du moment. Le chrono continue, le retard étant le même pour tous.
- Image illisible : deux échecs, ou 10 s sans réponse (8 s si son adresse n'arrive pas). La TV affiche « Image indisponible » et « L'hôte peut la passer depuis son téléphone : « Annuler l'image » ». Elle continue d'essayer : si l'image arrive, elle s'affiche.

**Contenu.**
- 80 images au lancement, 10 par thème. Tableaux célèbres en Culture générale, personnages historiques en Histoire.
- Quatre propositions différentes, 40 caractères au plus chacune (32 conseillés), une seule juste. Elles répondent à « Qu'est-ce que c'est ? » : pour un tableau, des titres d'œuvres, jamais des noms de peintres à la place du titre.
- **Œuvres d'art : l'auteur sous le titre**, plus petit et moins gras, de la même couleur, sur la TV et le téléphone. Nom d'usage (« Van Gogh »), vrai auteur de chaque œuvre. Sur les quatre propositions ou sur aucune : une fiche incomplète est refusée, sinon la bonne réponse se repère. Le titre fait alors 28 caractères au plus, l'auteur 18.
- **Une seule taille de texte pour les quatre propositions**, calculée sur la plus longue, avec un minimum lisible du canapé ; le rapport entre titre et auteur ne change jamais.
- Licences : CC0, domaine public ou CC BY seulement. Pas de personne reconnaissable (portraits peints anciens acceptés), de marque ni d'œuvre protégée. Sources et contrôles : plan, parties 7 et 8.
- Crédit affiché à la révélation sur la TV, sans répéter l'auteur quand il est déjà sous la bonne réponse (sauf en CC BY, dont la licence demande de le nommer), avec un **titre court** facultatif (60 caractères au plus) quand le titre officiel est très long. « Image recadrée » est ajouté en CC BY seulement, qui oblige à signaler les modifications ; même règle dans « Images de Blur ». Un titre court marqué « à vérifier » n'est pas publié tant que Loann ne l'a pas confirmé. Crédit complet de toutes les images dans « À propos et crédits », « Images de Blur », lu dans la base et visible seulement quand le jeu est ouvert.
- **Taille minimale, après recadrage au format du cadre** :

| Largeur utile | Résultat |
|---|---|
| 3 920 × 2 485 px ou plus | Départ à × 6 |
| À partir de 3 580 × 2 270 px | Départ réduit automatiquement, de × 5,9 à × 5 |
| En dessous | Refusée : « Image trop petite : 3 200 × 2 028 px après recadrage. Il faut au moins 3 580 × 2 270 px (départ × 5), idéalement 3 920 × 2 485 px (départ × 6). » |

**Sécurité.** Adresses des images, point de zoom et grossissement : lisibles par l'hôte et la TV présente seulement, jamais par un joueur, qui pourrait sinon voir l'image entière. Les noms de fichiers ne contiennent jamais la réponse. Le crédit n'est publié qu'à la révélation. Les règles de la base l'imposent :
- `tvImages` : écrit par l'hôte, lu par l'hôte et la TV présente. Un compte inscrit comme joueur est refusé, même s'il s'était déclaré TV avant.
- `cancelledImages` : lu par tous. `streakBefore` : hôte seul.
- `reveal/image` (crédit) et `reveal/teamErrors` (mauvaises lettres, 0 à 3) : refusés pendant la question.
- `questionCount` : une image de plus, seulement dans l'écriture qui annule l'image en cours, une fois par image.
- `settings/images` et le lancement : refusés si `config/zoomEnabled` ne vaut pas `true`.

**Limites connues.** Comme pour les autres jeux, le catalogue `questions/` est lisible par tout compte connecté : un joueur averti pourrait y chercher la réponse et l'adresse de l'image. Un tricheur peut aussi se faire passer pour une TV depuis un second navigateur non inscrit, comme pour l'extrait suivant du blind test. Ces deux limites sont acceptées, à rouvrir seulement si de la triche apparaît (la vraie correction demande l'offre Blaze, exclue). Une réponse arrivée moins d'une seconde après la fin du temps est acceptée, au minimum de points.

**Interrupteur.** `config/zoomEnabled` (console Firebase) : ouvert seulement s'il vaut `true`. Absent, `false` ou autre valeur : « Bientôt », création et lancement refusés. Pendant la lecture ou si elle échoue : dernier état connu, sinon ligne grisée sans étiquette. Le fermer n'interrompt pas une partie en cours, annulation d'image comprise ; la suivante est refusée.

**Statistiques anonymes.** Parties lancées et finies, images vues, bonnes et mauvaises réponses, sans rien sur les joueurs. Une image annulée ne compte pas, ni ses réponses : l'image est donc comptée au moment où la partie la quitte. Détail : `docs/statistiques.md`.

**Accueil.** Cinq lignes : Quiz, Blind test, Bluff, Gribouille, Blur en dernier (lavande, loupe, « Trouve l'image avant les autres. »). Le sous-titre « Choisis un jeu pour commencer. » disparaît. Jamais de défilement, tutoriel compris ; sur un très petit écran ou avec une grande police, les phrases s'effacent et les noms restent. Le tutoriel ne lit rien dans la base : à la toute première ouverture, Blur y est grisé, sans étiquette.
