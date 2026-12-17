# Relecture du lot BT-12 : 16 blind tests

Vérification Deezer du 2026-12-01 (`npm run music:review -- 12 celine-dion-mixte chansons-amour-mixte daft-punk-mixte dalida-mixte indochine-mixte jean-jacques-goldman-mixte johnny-hallyday-mixte karaoke-mixte michael-jackson-mixte orelsan-mixte queen-mixte road-trip-mixte slows-ballades-mixte taylor-swift-mixte the-beatles-mixte tubes-planetaires-mixte`). Popularité du morceau (rank) et
fans de l'artiste (nb_fan) à cette date ; ils changent avec le temps et ne sont jamais publiés. « Impossible » : rank sous
200 000 (titre d'album très peu écouté) et artiste à 50 000 fans ou plus, le jour de la vérification.
Morceaux cochés par `npm run music:verify` (« auto ») : artiste et titre identiques à Deezer, version
originale, extrait présent, paroles non explicites, extrait qui tient dans le minuteur. Après écoute, passer
`verifiedBy` à `"listened"` dans `content/music-check/<quizId>.json`.

## À écouter en priorité (5)

- `karaoke-mixte/kar-09` Lady Gaga — Born This Way (2 artistes « Lady Gaga » sur Deezer, album « Born This Way (International Special Edition Version) ») : <https://www.deezer.com/track/11747931>
- `chansons-amour-mixte/cam-01` Ed Sheeran — Perfect (2 artistes « Ed Sheeran » sur Deezer) : <https://www.deezer.com/track/142986206>
- `chansons-amour-mixte/cam-02` Elvis Presley — Can't Help Falling in Love (2 artistes « Elvis Presley » sur Deezer) : <https://www.deezer.com/track/551383>
- `celine-dion-mixte/cdn-01` Céline Dion — S'il suffisait d'aimer (échantillon de ce blind test) : <https://www.deezer.com/track/627441>
- `daft-punk-mixte/dfp-01` Daft Punk — Harder, Better, Faster, Stronger (échantillon de ce blind test) : <https://www.deezer.com/track/3135556>

## Les blind tests

| Blind test | Identifiant | Genre | Décennie | Niveau |
|---|---|---|---|---|
| Céline Dion : mix | `celine-dion-mixte` | Pop | toutes époques | ? |
| Chansons d'amour | `chansons-amour-mixte` | Pop | toutes époques | ? |
| Daft Punk : mix | `daft-punk-mixte` | Électro | toutes époques | ? |
| Dalida : mix | `dalida-mixte` | Chanson | toutes époques | ? |
| Indochine : mix | `indochine-mixte` | Rock | toutes époques | ? |
| Goldman : mix | `jean-jacques-goldman-mixte` | Chanson | toutes époques | ? |
| Johnny Hallyday : mix | `johnny-hallyday-mixte` | Rock | toutes époques | ? |
| Soirée karaoké | `karaoke-mixte` | Pop | toutes époques | ? |
| Michael Jackson : mix | `michael-jackson-mixte` | Pop | toutes époques | ? |
| Orelsan : mix | `orelsan-mixte` | Rap | toutes époques | ? |
| Queen : mix | `queen-mixte` | Rock | toutes époques | ? |
| Road trip | `road-trip-mixte` | Pop | toutes époques | Facile |
| Slows et ballades | `slows-ballades-mixte` | Pop | toutes époques | Facile |
| Taylor Swift : mix | `taylor-swift-mixte` | Pop | toutes époques | ? |
| The Beatles : mix | `the-beatles-mixte` | Rock | toutes époques | ? |
| Tubes planétaires | `tubes-planetaires-mixte` | Pop | toutes époques | ? |

## Céline Dion : mix (`celine-dion-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cdn-01 | [627441](https://www.deezer.com/track/627441) | Céline Dion | S'il suffisait d'aimer | Pop | ? | 919 825 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-02 | [714269242](https://www.deezer.com/track/714269242) | Céline Dion | All by Myself | Pop | ? | 840 623 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-03 | [70627953](https://www.deezer.com/track/70627953) | Céline Dion | The Power of Love | Pop | ? | 808 526 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-04 | [14552288](https://www.deezer.com/track/14552288) | Céline Dion | Because You Loved Me | Pop | ? | 789 920 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-05 | [70627955](https://www.deezer.com/track/70627955) | Céline Dion | Think Twice | Pop | ? | 589 657 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-06 | [14552292](https://www.deezer.com/track/14552292) | Céline Dion | I'm Alive | Pop | ? | 888 923 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-07 | [763662102](https://www.deezer.com/track/763662102) | Céline Dion | A New Day Has Come | Pop | ? | 640 722 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-08 | [714269192](https://www.deezer.com/track/714269192) | Céline Dion | It's All Coming Back to Me Now | Pop | ? | 812 890 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-09 | [1016725](https://www.deezer.com/track/1016725) | Céline Dion | Where Does My Heart Beat Now | Pop | ? | 565 840 | 3 764 534 | 2026-12-01 | oui | non | auto |
| cdn-10 | [14552286](https://www.deezer.com/track/14552286) | Céline Dion | That's the Way It Is | Pop | ? | 751 951 | 3 764 534 | 2026-12-01 | oui | non | auto |

## Chansons d'amour (`chansons-amour-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cam-01 | [142986206](https://www.deezer.com/track/142986206) | Ed Sheeran | Perfect | Pop | ? | 930 170 | 20 989 340 | 2026-12-01 | oui | non | auto |
| cam-02 | [551383](https://www.deezer.com/track/551383) | Elvis Presley | Can't Help Falling in Love | Pop | ? | 796 010 | 3 280 602 | 2026-12-01 | oui | non | auto |
| cam-03 | [8011850](https://www.deezer.com/track/8011850) | Bruno Mars | Just the Way You Are | Pop | ? | 917 300 | 12 894 364 | 2026-12-01 | oui | non | auto |
| cam-04 | [561686](https://www.deezer.com/track/561686) | Joe Dassin | Et si tu n'existais pas | Pop | ? | 890 360 | 689 602 | 2026-12-01 | oui | non | auto |
| cam-05 | [119874134](https://www.deezer.com/track/119874134) | Serge Gainsbourg | Je t'aime... moi non plus (Deezer : Je t'aime moi non plus) | Pop | ? | 602 372 | 877 707 | 2026-12-01 | oui | non | auto |
| cam-06 | [3783107532](https://www.deezer.com/track/3783107532) | Christophe | Aline | Pop | ? | 853 587 | 219 719 | 2026-12-01 | oui | non | auto |
| cam-07 | [774810272](https://www.deezer.com/track/774810272) | Michel Sardou | Je vais t'aimer | Pop | ? | 809 767 | 865 371 | 2026-12-01 | oui | non | auto |
| cam-08 | [1157007172](https://www.deezer.com/track/1157007172) | Daniel Balavoine | Sauver l'amour | Pop | ? | 803 241 | 1 206 762 | 2026-12-01 | oui | non | auto |
| cam-09 | [612486382](https://www.deezer.com/track/612486382) | Vianney | Je m'en vais | Pop | ? | 889 024 | 2 042 293 | 2026-12-01 | oui | non | auto |
| cam-10 | [953602](https://www.deezer.com/track/953602) | MIKA | Grace Kelly | Pop | ? | 785 837 | 1 079 361 | 2026-12-01 | oui | non | auto |

## Daft Punk : mix (`daft-punk-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| dfp-01 | [3135556](https://www.deezer.com/track/3135556) | Daft Punk | Harder, Better, Faster, Stronger | Électro | ? | 810 329 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-02 | [3135555](https://www.deezer.com/track/3135555) | Daft Punk | Digital Love | Électro | ? | 758 096 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-03 | [3129772](https://www.deezer.com/track/3129772) | Daft Punk | Da Funk | Électro | ? | 776 740 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-04 | [3135554](https://www.deezer.com/track/3135554) | Daft Punk | Aerodynamic | Électro | ? | 765 541 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-05 | [3155983](https://www.deezer.com/track/3155983) | Daft Punk | Technologic | Électro | ? | 660 774 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-06 | [3155977](https://www.deezer.com/track/3155977) | Daft Punk | Robot Rock | Électro | ? | 664 036 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-07 | [67238732](https://www.deezer.com/track/67238732) | Daft Punk | Instant Crush | Électro | ? | 972 797 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-08 | [67238733](https://www.deezer.com/track/67238733) | Daft Punk | Lose Yourself to Dance | Électro | ? | 843 964 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-09 | [67238730](https://www.deezer.com/track/67238730) | Daft Punk | Giorgio by Moroder | Électro | ? | 793 082 | 5 248 097 | 2026-12-01 | oui | non | auto |
| dfp-10 | [3135561](https://www.deezer.com/track/3135561) | Daft Punk | Something About Us | Électro | ? | 817 122 | 5 248 097 | 2026-12-01 | oui | non | auto |

## Dalida : mix (`dalida-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| dld-01 | [1149282](https://www.deezer.com/track/1149282) | Dalida | Gigi l'amoroso | Chanson | ? | 792 526 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-02 | [139876103](https://www.deezer.com/track/139876103) | Dalida | Bambino | Chanson | ? | 682 374 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-03 | [1165845](https://www.deezer.com/track/1165845) | Dalida | Il venait d'avoir 18 ans | Chanson | ? | 759 144 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-04 | [7314746](https://www.deezer.com/track/7314746) | Dalida | Laissez-moi danser | Chanson | ? | 751 420 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-05 | [139876311](https://www.deezer.com/track/139876311) | Dalida | Salma ya salama | Chanson | ? | 745 392 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-06 | [71560144](https://www.deezer.com/track/71560144) | Dalida | Génération 78 | Chanson | ? | 471 149 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-07 | [71560103](https://www.deezer.com/track/71560103) | Dalida | J'attendrai | Chanson | ? | 649 775 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-08 | [139876239](https://www.deezer.com/track/139876239) | Dalida | Je suis malade | Chanson | ? | 668 798 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-09 | [139876145](https://www.deezer.com/track/139876145) | Dalida | Les enfants du Pirée | Chanson | ? | 406 996 | 614 588 | 2026-12-01 | oui | non | auto |
| dld-10 | [1182618](https://www.deezer.com/track/1182618) | Dalida | Histoire d'aimer | Chanson | ? | 39 507 | 614 588 | 2026-12-01 | oui | non | auto |

## Indochine : mix (`indochine-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| idc-01 | [1132016](https://www.deezer.com/track/1132016) | Indochine | Canary Bay | Rock | ? | 726 535 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-02 | [1077176](https://www.deezer.com/track/1077176) | Indochine | 3e sexe | Rock | ? | 695 459 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-03 | [1082044](https://www.deezer.com/track/1082044) | Indochine | Miss Paramount | Rock | ? | 500 602 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-04 | [1048928](https://www.deezer.com/track/1048928) | Indochine | Tes yeux noirs | Rock | ? | 681 764 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-05 | [6687580](https://www.deezer.com/track/6687580) | Indochine | Le dernier jour | Rock | ? | 207 553 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-06 | [1084026](https://www.deezer.com/track/1084026) | Indochine | Punishment Park | Rock | ? | 457 425 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-07 | [402757422](https://www.deezer.com/track/402757422) | Indochine | Station 13 | Rock | ? | 563 874 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-08 | [64449028](https://www.deezer.com/track/64449028) | Indochine | College Boy | Rock | ? | 499 893 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-09 | [1081422](https://www.deezer.com/track/1081422) | Indochine | Un jour dans notre vie | Rock | ? | 383 561 | 1 311 605 | 2026-12-01 | oui | non | auto |
| idc-10 | [1083114](https://www.deezer.com/track/1083114) | Indochine | Savoure le rouge | Rock | ? | 419 310 | 1 311 605 | 2026-12-01 | oui | non | auto |

## Goldman : mix (`jean-jacques-goldman-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| jjg-01 | [596760](https://www.deezer.com/track/596760) | Jean-Jacques Goldman | Il suffira d'un signe | Chanson | ? | 740 422 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-02 | [7120489](https://www.deezer.com/track/7120489) | Jean-Jacques Goldman | Quand la musique est bonne | Chanson | ? | 902 368 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-03 | [582165](https://www.deezer.com/track/582165) | Jean-Jacques Goldman | Puisque tu pars | Chanson | ? | 809 374 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-04 | [7120485](https://www.deezer.com/track/7120485) | Jean-Jacques Goldman | Comme toi | Chanson | ? | 847 401 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-05 | [730187082](https://www.deezer.com/track/730187082) | Jean-Jacques Goldman | Encore un matin | Chanson | ? | 756 280 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-06 | [730166792](https://www.deezer.com/track/730166792) | Jean-Jacques Goldman | Pas toi | Chanson | ? | 779 776 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-07 | [730166832](https://www.deezer.com/track/730166832) | Jean-Jacques Goldman | Je marche seul | Chanson | ? | 777 051 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-08 | [582159](https://www.deezer.com/track/582159) | Jean-Jacques Goldman | C'est ta chance | Chanson | ? | 641 111 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-09 | [7120488](https://www.deezer.com/track/7120488) | Jean-Jacques Goldman | Veiller tard | Chanson | ? | 579 024 | 1 894 460 | 2026-12-01 | oui | non | auto |
| jjg-10 | [582170](https://www.deezer.com/track/582170) | Jean-Jacques Goldman | Elle a fait un bébé toute seule | Chanson | ? | 696 441 | 1 894 460 | 2026-12-01 | oui | non | auto |

## Johnny Hallyday : mix (`johnny-hallyday-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| jhy-01 | [14113667](https://www.deezer.com/track/14113667) | Johnny Hallyday | Que je t'aime | Rock | ? | 756 499 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-02 | [2254111](https://www.deezer.com/track/2254111) | Johnny Hallyday | Gabrielle | Rock | ? | 751 998 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-03 | [7371095](https://www.deezer.com/track/7371095) | Johnny Hallyday | Marie | Rock | ? | 804 757 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-04 | [2329884](https://www.deezer.com/track/2329884) | Johnny Hallyday | Le pénitencier | Rock | ? | 742 337 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-05 | [922605](https://www.deezer.com/track/922605) | Johnny Hallyday | Noir c'est noir | Rock | ? | 593 597 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-06 | [2178419](https://www.deezer.com/track/2178419) | Johnny Hallyday | Retiens la nuit | Rock | ? | 643 522 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-07 | [922442](https://www.deezer.com/track/922442) | Johnny Hallyday | Sang pour sang | Rock | ? | 783 095 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-08 | [2285469](https://www.deezer.com/track/2285469) | Johnny Hallyday | Oh Ma Jolie Sarah (Deezer : Oh ! ma jolie Sarah) | Rock | ? | 535 967 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-09 | [2308590](https://www.deezer.com/track/2308590) | Johnny Hallyday | Je te promets | Rock | ? | 922 454 | 1 393 595 | 2026-12-01 | oui | non | auto |
| jhy-10 | [4246272](https://www.deezer.com/track/4246272) | Johnny Hallyday | Ma gueule | Rock | ? | 640 025 | 1 393 595 | 2026-12-01 | oui | non | auto |

## Soirée karaoké (`karaoke-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| kar-01 | [3092940](https://www.deezer.com/track/3092940) | The Human League | Don't You Want Me | Pop | ? | 760 999 | 206 522 | 2026-12-01 | oui | non | auto |
| kar-02 | [106344460](https://www.deezer.com/track/106344460) | Dexys Midnight Runners | Come On Eileen | Pop | ? | 825 415 | 22 639 | 2026-12-01 | oui | non | auto |
| kar-03 | [2509817](https://www.deezer.com/track/2509817) | The Buggles | Video Killed the Radio Star | Pop | ? | 810 233 | 19 393 | 2026-12-01 | oui | non | auto |
| kar-04 | [3109247](https://www.deezer.com/track/3109247) | The Proclaimers | I'm Gonna Be (500 Miles) | Pop | ? | 740 262 | 27 381 | 2026-12-01 | oui | non | auto |
| kar-05 | [1056919](https://www.deezer.com/track/1056919) | The Bangles | Walk Like an Egyptian | Pop | ? | 778 512 | 118 744 | 2026-12-01 | oui | non | auto |
| kar-06 | [1749949](https://www.deezer.com/track/1749949) | Bill Haley & His Comets | Rock Around the Clock | Pop | ? | 613 650 | 46 269 | 2026-12-01 | oui | non | auto |
| kar-07 | [104816990](https://www.deezer.com/track/104816990) | Ritchie Valens | La Bamba | Pop | ? | 485 645 | 42 431 | 2026-12-01 | oui | non | auto |
| kar-08 | [884041](https://www.deezer.com/track/884041) | ABBA | Gimme! Gimme! Gimme! (A Man After Midnight) | Pop | ? | 935 426 | 3 217 445 | 2026-12-01 | oui | non | auto |
| kar-09 | [11747931](https://www.deezer.com/track/11747931) | Lady Gaga | Born This Way | Pop | ? | 762 871 | 9 386 155 | 2026-12-01 | oui | non | auto |
| kar-10 | [555755](https://www.deezer.com/track/555755) | The Weather Girls | It's Raining Men | Pop | ? | 799 668 | 25 060 | 2026-12-01 | oui | non | auto |

## Michael Jackson : mix (`michael-jackson-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| mjk-01 | [4763165](https://www.deezer.com/track/4763165) | Michael Jackson | Beat It | Pop | ? | 970 264 | 13 324 689 | 2026-12-01 | oui | non | auto |
| mjk-02 | [59509511](https://www.deezer.com/track/59509511) | Michael Jackson | Smooth Criminal | Pop | ? | 643 001 | 13 324 689 | 2026-12-01 | oui | non | auto |
| mjk-03 | [59509531](https://www.deezer.com/track/59509531) | Michael Jackson | Bad | Pop | ? | 907 253 | 13 324 689 | 2026-12-01 | oui | non | auto |
| mjk-04 | [15593566](https://www.deezer.com/track/15593566) | Michael Jackson | Black or White | Pop | ? | 853 524 | 13 324 689 | 2026-12-01 | oui | non | auto |
| mjk-05 | [4603411](https://www.deezer.com/track/4603411) | Michael Jackson | Man in the Mirror | Pop | ? | 842 795 | 13 324 689 | 2026-12-01 | oui | non | auto |
| mjk-06 | [15593565](https://www.deezer.com/track/15593565) | Michael Jackson | Heal the World | Pop | ? | 864 380 | 13 324 690 | 2026-12-01 | oui | non | auto |
| mjk-07 | [15586296](https://www.deezer.com/track/15586296) | Michael Jackson | Don't Stop 'Til You Get Enough | Pop | ? | 926 325 | 13 324 690 | 2026-12-01 | oui | non | auto |
| mjk-08 | [15586286](https://www.deezer.com/track/15586286) | Michael Jackson | Rock with You | Pop | ? | 876 610 | 13 324 690 | 2026-12-01 | oui | non | auto |
| mjk-09 | [15586317](https://www.deezer.com/track/15586317) | Michael Jackson | Off the Wall | Pop | ? | 723 122 | 13 324 690 | 2026-12-01 | oui | non | auto |
| mjk-10 | [15586288](https://www.deezer.com/track/15586288) | Michael Jackson | She's Out of My Life | Pop | ? | 593 176 | 13 324 690 | 2026-12-01 | oui | non | auto |

## Orelsan : mix (`orelsan-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ors-01 | [13789085](https://www.deezer.com/track/13789085) | Orelsan | La terre est ronde | Rap | ? | 882 736 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-02 | [414838122](https://www.deezer.com/track/414838122) | Orelsan | Basique | Rap | ? | 871 626 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-03 | [13789090](https://www.deezer.com/track/13789090) | Orelsan | Suicide social | Rap | ? | 736 722 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-04 | [414838142](https://www.deezer.com/track/414838142) | Orelsan | Défaite de famille | Rap | ? | 794 225 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-05 | [414838112](https://www.deezer.com/track/414838112) | Orelsan | La fête est finie | Rap | ? | 681 766 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-06 | [414838232](https://www.deezer.com/track/414838232) | Orelsan | Notes pour trop tard | Rap | ? | 855 366 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-07 | [13789082](https://www.deezer.com/track/13789082) | Orelsan | Si seul | Rap | ? | 728 573 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-08 | [414838182](https://www.deezer.com/track/414838182) | Orelsan | Christophe | Rap | ? | 667 255 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-09 | [414838132](https://www.deezer.com/track/414838132) | Orelsan | Tout va bien | Rap | ? | 768 974 | 2 743 965 | 2026-12-01 | oui | non | auto |
| ors-10 | [1544258372](https://www.deezer.com/track/1544258372) | Orelsan | L'odeur de l'essence | Rap | ? | 838 187 | 2 743 965 | 2026-12-01 | oui | non | auto |

## Queen : mix (`queen-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| qun-01 | [4092326601](https://www.deezer.com/track/4092326601) | Queen | Radio Ga Ga | Rock | ? | 873 744 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-02 | [4092339021](https://www.deezer.com/track/4092339021) | Queen | We Are the Champions | Rock | ? | 788 332 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-03 | [4091936611](https://www.deezer.com/track/4091936611) | Queen | Somebody to Love | Rock | ? | 832 516 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-04 | [4091936641](https://www.deezer.com/track/4091936641) | Queen | Killer Queen | Rock | ? | 828 086 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-05 | [4092326581](https://www.deezer.com/track/4092326581) | Queen | A Kind of Magic | Rock | ? | 849 006 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-06 | [4092326671](https://www.deezer.com/track/4092326671) | Queen | Who Wants to Live Forever | Rock | ? | 743 948 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-07 | [4091936691](https://www.deezer.com/track/4091936691) | Queen | Crazy Little Thing Called Love | Rock | ? | 769 459 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-08 | [4092338901](https://www.deezer.com/track/4092338901) | Queen | Bicycle Race | Rock | ? | 687 567 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-09 | [4092338891](https://www.deezer.com/track/4092338891) | Queen | Fat Bottomed Girls | Rock | ? | 692 255 | 12 892 258 | 2026-12-01 | oui | non | auto |
| qun-10 | [4092326631](https://www.deezer.com/track/4092326631) | Queen | Innuendo | Rock | ? | 609 919 | 12 892 258 | 2026-12-01 | oui | non | auto |

## Road trip (`road-trip-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| rtr-01 | [82697686](https://www.deezer.com/track/82697686) | John Denver | Take Me Home, Country Roads | Pop | Facile | 849 859 | 208 658 | 2026-12-01 | oui | non | auto |
| rtr-02 | [953097](https://www.deezer.com/track/953097) | The Killers | Mr. Brightside | Pop | Facile | 936 416 | 2 251 044 | 2026-12-01 | oui | non | auto |
| rtr-03 | [2924841](https://www.deezer.com/track/2924841) | Kings of Leon | Use Somebody | Pop | Facile | 826 218 | 2 402 311 | 2026-12-01 | oui | non | auto |
| rtr-04 | [3156968](https://www.deezer.com/track/3156968) | Lenny Kravitz | Fly Away | Pop | Facile | 800 004 | 1 887 460 | 2026-12-01 | oui | non | auto |
| rtr-05 | [785176](https://www.deezer.com/track/785176) | Red Hot Chili Peppers | Under the Bridge | Pop | Facile | 951 375 | 7 752 792 | 2026-12-01 | oui | non | auto |
| rtr-06 | [883648](https://www.deezer.com/track/883648) | Creedence Clearwater Revival | Fortunate Son | Pop | Facile | 901 963 | 1 608 661 | 2026-12-01 | oui | non | auto |
| rtr-07 | [2483915](https://www.deezer.com/track/2483915) | Bruce Springsteen | Born to Run | Pop | Facile | 620 839 | 1 830 095 | 2026-12-01 | oui | non | auto |
| rtr-08 | [2303727](https://www.deezer.com/track/2303727) | Tom Petty | Free Fallin' | Pop | Facile | 682 561 | 118 260 | 2026-12-01 | oui | non | auto |
| rtr-09 | [694980152](https://www.deezer.com/track/694980152) | ZZ Top | La Grange | Pop | Facile | 846 380 | 1 516 516 | 2026-12-01 | oui | non | auto |
| rtr-10 | [674711](https://www.deezer.com/track/674711) | The Cars | Drive | Pop | Facile | 832 870 | 152 445 | 2026-12-01 | oui | non | auto |

## Slows et ballades (`slows-ballades-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| slb-01 | [7193834](https://www.deezer.com/track/7193834) | John Lennon | Imagine | Pop | Facile | 892 710 | 2 612 272 | 2026-12-01 | oui | non | auto |
| slb-02 | [108733464](https://www.deezer.com/track/108733464) | Jeff Buckley | Hallelujah | Pop | Facile | 830 899 | 333 758 | 2026-12-01 | oui | non | auto |
| slb-03 | [4654895](https://www.deezer.com/track/4654895) | Eric Clapton | Tears in Heaven | Pop | Facile | 709 579 | 2 821 135 | 2026-12-01 | oui | non | auto |
| slb-04 | [128846783](https://www.deezer.com/track/128846783) | Johnny Cash | Hurt | Pop | Facile | 806 548 | 1 831 468 | 2026-12-01 | oui | non | auto |
| slb-05 | [855863](https://www.deezer.com/track/855863) | Kansas | Dust in the Wind | Pop | Facile | 857 999 | 378 427 | 2026-12-01 | oui | non | auto |
| slb-06 | [64482460](https://www.deezer.com/track/64482460) | Passenger | Let Her Go | Pop | Facile | 831 834 | 1 360 459 | 2026-12-01 | oui | non | auto |
| slb-07 | [2693742812](https://www.deezer.com/track/2693742812) | Andrea Bocelli | Time to Say Goodbye | Pop | Facile | 337 890 | 1 236 334 | 2026-12-01 | oui | non | auto |
| slb-08 | [3106505](https://www.deezer.com/track/3106505) | Coldplay | Fix You | Pop | Facile | 907 858 | 18 487 257 | 2026-12-01 | oui | non | auto |
| slb-09 | [1787569267](https://www.deezer.com/track/1787569267) | Sinéad O'Connor | Nothing Compares 2 U | Pop | Facile | 831 988 | 136 193 | 2026-12-01 | oui | non | auto |
| slb-10 | [18190280](https://www.deezer.com/track/18190280) | Lana Del Rey | Summertime Sadness | Pop | Facile | 953 764 | 5 864 447 | 2026-12-01 | oui | non | auto |

## Taylor Swift : mix (`taylor-swift-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| tsw-01 | [2917264](https://www.deezer.com/track/2917264) | Taylor Swift | Love Story | Pop | ? | 776 570 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-02 | [89077547](https://www.deezer.com/track/89077547) | Taylor Swift | Blank Space | Pop | ? | 856 483 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-03 | [1976903157](https://www.deezer.com/track/1976903157) | Taylor Swift | Anti-Hero | Pop | ? | 806 376 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-04 | [4634582](https://www.deezer.com/track/4634582) | Taylor Swift | You Belong with Me | Pop | ? | 627 635 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-05 | [89077559](https://www.deezer.com/track/89077559) | Taylor Swift | Bad Blood | Pop | ? | 751 963 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-06 | [89077549](https://www.deezer.com/track/89077549) | Taylor Swift | Style | Pop | ? | 791 510 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-07 | [737967292](https://www.deezer.com/track/737967292) | Taylor Swift | Cruel Summer | Pop | ? | 907 898 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-08 | [737967302](https://www.deezer.com/track/737967302) | Taylor Swift | Lover | Pop | ? | 732 599 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-09 | [529117811](https://www.deezer.com/track/529117811) | Taylor Swift | All Too Well | Pop | ? | 425 763 | 12 803 789 | 2026-12-01 | oui | non | auto |
| tsw-10 | [1199760462](https://www.deezer.com/track/1199760462) | Taylor Swift | Willow | Pop | ? | 670 872 | 12 803 789 | 2026-12-01 | oui | non | auto |

## The Beatles : mix (`the-beatles-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| btl-01 | [116348656](https://www.deezer.com/track/116348656) | The Beatles | Let It Be | Rock | ? | 892 844 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-02 | [116348612](https://www.deezer.com/track/116348612) | The Beatles | Yesterday | Rock | ? | 815 446 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-03 | [116348452](https://www.deezer.com/track/116348452) | The Beatles | Come Together | Rock | ? | 841 971 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-04 | [116348464](https://www.deezer.com/track/116348464) | The Beatles | Here Comes the Sun | Rock | ? | 886 736 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-05 | [116348610](https://www.deezer.com/track/116348610) | The Beatles | Help! | Rock | ? | 801 707 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-06 | [116348624](https://www.deezer.com/track/116348624) | The Beatles | Penny Lane | Rock | ? | 654 575 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-07 | [116348724](https://www.deezer.com/track/116348724) | The Beatles | Yellow Submarine | Rock | ? | 687 116 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-08 | [116348622](https://www.deezer.com/track/116348622) | The Beatles | Eleanor Rigby | Rock | ? | 729 218 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-09 | [116348264](https://www.deezer.com/track/116348264) | The Beatles | Michelle | Rock | ? | 721 978 | 8 190 030 | 2026-12-01 | oui | non | auto |
| btl-10 | [116348626](https://www.deezer.com/track/116348626) | The Beatles | All You Need Is Love | Rock | ? | 676 708 | 8 190 030 | 2026-12-01 | oui | non | auto |

## Tubes planétaires (`tubes-planetaires-mixte`)

| Question | Id Deezer | Artiste | Titre | Genre | Niveau | Rank | Fans (nb_fan) | Vérifié le | Extrait | Explicite | Vérifié par |
|---|---|---|---|---|---|---|---|---|---|---|---|
| tpl-01 | [394338432](https://www.deezer.com/track/394338432) | PSY | Gangnam Style | Pop | ? | 393 338 | 895 539 | 2026-12-01 | oui | non | auto |
| tpl-02 | [699056262](https://www.deezer.com/track/699056262) | Lil Nas X | Old Town Road | Pop | ? | 814 298 | 1 735 386 | 2026-12-01 | oui | non | auto |
| tpl-03 | [1873297197](https://www.deezer.com/track/1873297197) | Rema | Calm Down | Pop | ? | 932 870 | 581 298 | 2026-12-01 | oui | non | auto |
| tpl-04 | [6789673](https://www.deezer.com/track/6789673) | Lady Gaga | Poker Face | Pop | ? | 351 491 | 9 386 159 | 2026-12-01 | oui | non | auto |
| tpl-05 | [71645431](https://www.deezer.com/track/71645431) | Katy Perry | Roar | Pop | ? | 896 113 | 9 842 041 | 2026-12-01 | oui | non | auto |
| tpl-06 | [1110625612](https://www.deezer.com/track/1110625612) | Maroon 5 | Girls Like You | Pop | ? | 262 369 | 11 454 272 | 2026-12-01 | oui | non | auto |
| tpl-07 | [113876568](https://www.deezer.com/track/113876568) | Major Lazer | Lean On | Pop | ? | 907 141 | 7 657 846 | 2026-12-01 | oui | non | auto |
| tpl-08 | [12565420](https://www.deezer.com/track/12565420) | LMFAO | Party Rock Anthem | Pop | ? | 831 299 | 4 280 005 | 2026-12-01 | oui | non | auto |
| tpl-09 | [632447](https://www.deezer.com/track/632447) | *NSYNC | Bye Bye Bye | Pop | ? | 851 923 | 311 723 | 2026-12-01 | oui | non | auto |
| tpl-10 | [2397026](https://www.deezer.com/track/2397026) | Vanilla Ice | Ice Ice Baby | Pop | ? | 714 129 | 54 688 | 2026-12-01 | oui | non | auto |

