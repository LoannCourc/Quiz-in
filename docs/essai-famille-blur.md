# Essai en famille de Blur : préparation

La soirée se joue sur un projet Firebase de **test**, gratuit et séparé de la production. La TV et le site des joueurs sont en ligne dans ce projet, et l'appli marche seule : **aucun serveur à lancer sur le PC.** Le déroulé de la soirée tient sur une page : `docs/essai-famille-blur-fiche.html` (à ouvrir dans Chrome, puis Ctrl+P).

**Trois règles**
- **La TV s'ouvre dans Chrome, jamais avec le Cast.** Dans « Quiz'in Dev », « Afficher sur la TV » donne l'adresse à ouvrir. Dans l'appli du store, le Cast ouvre la TV de production.
- **La fluidité sur la box se teste avec le canal `essai-tv`, pas avec cet essai.**
- **Un téléphone doit rester en 1.3.1, pour vérifier que Blur n'y apparaît pas.**

## A. Matériel

- N'importe quel ordinateur relié à la TV en HDMI, ou un onglet Chrome casté (menu de Chrome, « Caster »).
- Internet sur chaque appareil : Wi-Fi ou 4G, peu importe le réseau.
- Un téléphone Android pour l'hôte, avec « Quiz'in Dev » (partie D). Elle s'installe à côté de l'appli du store, sans la remplacer : badges et réglages gardés.
- Un téléphone avec l'appli du store en 1.3.1. Ce peut être celui de l'hôte : les deux icônes se ressemblent, seul le nom change.
- Au moins trois téléphones de joueurs, dont un iPhone si possible : les équipes demandent quatre joueurs, hôte compris.

## B. Projet de test (une seule fois, environ 10 minutes)

Dans https://console.firebase.google.com :

1. « Créer un projet ». Nom : `quiz-in-test`. Refuse Google Analytics et Gemini. **Si une carte bancaire est demandée, arrête-toi.**
2. Roue dentée > « Paramètres du projet » : l'**ID du projet** doit être exactement `quiz-in-test`. Les scripts refusent tout autre nom.
3. Même page, en bas, « Vos applications » > icône Web `</>`. Nom : `Quiz'in test`. Ne coche pas Hosting. Enregistre, puis continue vers la console : rien à copier.
4. « Authentication » > « Commencer » > « Anonyme » > activer > enregistrer.
5. « Realtime Database » > « Créer une base de données ». Emplacement : **Belgique (europe-west1)**. Mode **verrouillé**.
6. « Hosting » > « Commencer », puis « Suivant » jusqu'au bout, sans lancer les commandes affichées.
7. Créer le site des joueurs, dans PowerShell :
   ```powershell
   cd C:\dev\quiz-in-recul
   firebase hosting:sites:create quiz-in-test-joueurs --project quiz-in-test
   ```
   Si Firebase refuse ce nom ou en propose un autre, **arrête-toi** et dis-le-moi : le nom est écrit dans l'appli.

## C. Envoyer la TV, le site des joueurs et les images (environ 5 minutes)

Dans PowerShell, une ligne à la fois. Attends la fin de chacune.

1. Aller dans le dossier de Blur :
   ```powershell
   cd C:\dev\quiz-in-recul
   ```
2. Fabriquer les questions des autres jeux :
   ```powershell
   npm --prefix content run build
   ```
3. Fabriquer les images, avec tes derniers réglages (n'approuve rien) :
   ```powershell
   npm --prefix content run images:essai
   ```
4. Tout construire et contrôler, **sans rien envoyer** :
   ```powershell
   node scripts/test-project/blur.mjs quiz-in-test
   ```
   La dernière ligne doit dire « Rien n'a été envoyé ».
5. Envoyer les règles de la base, la TV avec ses images, le site des joueurs et les questions, et ouvrir Blur et le blind test dans ce projet seulement :
   ```powershell
   node scripts/test-project/blur.mjs quiz-in-test --execute
   ```
   Les dernières lignes doivent dire « Projet de test rempli », puis donner les deux adresses.

Quelque chose change ensuite ? Image ou texte : refais 3 et 5. Écran de la TV ou du site des joueurs : refais 5. Les images d'essai repartent à chaque envoi avec la TV.

Le script n'accepte que `quiz-in-test`. Il n'envoie rien si la TV ou le site des joueurs contient un réglage de production.

## D. Fabriquer et installer l'APK autonome (environ 35 minutes)

Il contient tout le code de l'appli : le téléphone n'a plus besoin du PC. Il **remplace** « Quiz'in Dev » relié au PC, pas l'appli du store.

**Avant de commencer** : arrête avec Ctrl+C toute fenêtre où tourne `npx expo start`, ferme Chrome, Edge, Discord, Deezer, VS Code et Android Studio, garde 10 Go libres sur le disque, laisse le PC sur secteur.

1. Vérifier que tout est prêt, sans rien fabriquer :
   ```powershell
   cd C:\dev\quiz-in-recul
   node scripts/test-project/apk.mjs quiz-in-test
   ```
2. Fabriquer et contrôler :
   ```powershell
   node scripts/test-project/apk.mjs quiz-in-test --execute
   ```
   La dernière ligne doit dire « APK prêt à transférer ». **Si elle dit « APK REFUSÉ », ne l'installe pas** et envoie-moi le message.
3. Ouvrir le dossier du résultat :
   ```powershell
   explorer C:\dev\apk-essai
   ```
4. Brancher le téléphone en mode « Transfert de fichiers », puis copier `Quizin-Dev-autonome.apk` dans son dossier « Download ».
5. Sur le téléphone, ouvrir ce fichier dans « Mes fichiers » et accepter la mise à jour de « Quiz'in Dev ».

L'APK est refusé s'il contient la base de production, si son identifiant n'est pas `com.herocorp.quizin.dev`, ou si le code de l'appli n'est pas dedans. Pour refaire ce contrôle plus tard :
```powershell
node scripts/test-project/apk.mjs quiz-in-test --controle
```

Un changement dans **l'appli** demande de refaire 2 à 5. Un changement d'image, de texte, de TV ou de site des joueurs demande seulement la partie C.

| Problème | Solution |
|---|---|
| Mémoire insuffisante, ou `Java heap space` | Ferme d'autres programmes, puis refais 2 : le travail déjà fait est gardé |
| « app/android n'est pas celui de Quiz'in Dev » | Partie G, étapes 1, 2, 5, 6 et 10, puis refais 1 |
| Le téléphone dit « Appli non installée » | Ne désinstalle rien : copie-moi le message |
| Autre erreur | Copie-moi les 30 dernières lignes et n'insiste pas |

## E. Le jour de l'essai

1. Sur le téléphone de l'hôte, ouvre « Quiz'in Dev » (pas « Quiz'in »). La première fois, le tutoriel s'affiche : touche « Passer ».
2. Crée une partie de Blur avec les quatre thèmes et 10 images : le code s'affiche.
3. Touche « Afficher sur la TV » : l'adresse à ouvrir s'affiche, avec « M'envoyer » pour la recevoir sur l'ordinateur. Tu peux aussi la taper dans Chrome :
   ```
   https://quiz-in-test.web.app/?code=CODE
   ```
   F11 pour le plein écran, puis un clic sur la page pour autoriser le son.
4. Les joueurs scannent le QR code de la TV, ou celui de « Inviter ». Les deux mènent au site des joueurs de test.

**Fais ces étapes la veille, seul, avec un téléphone de joueur en 4G.**

| Problème | Solution |
|---|---|
| « Partie introuvable » sur la TV | L'adresse doit commencer par `quiz-in-test.web.app` |
| La TV n'affiche plus les images | Refais la partie C, étape 5 |
| Blur ou le blind test est grisé, ou dit « Bientôt » | Tu es dans l'appli du store : ouvre « Quiz'in Dev ». Sinon, refais la partie C, étape 5 |

## F. Revenir à l'APK relié au PC

Il est gardé dans `C:\dev\apk-essai\Quizin-Dev-relie-au-PC.apk`. Copie-le dans « Download » et ouvre-le, comme en D.3 à D.5 : il remplace l'APK autonome. Les deux ont la même signature, rien à désinstaller. Il a besoin du PC : suis ensuite la partie H.

Dans l'autre sens, réinstalle `Quizin-Dev-autonome.apk`.

## G. Secours : fabriquer l'APK relié au PC (câble USB)

Déjà fait, et gardé dans `C:\dev\apk-essai`. À refaire seulement si ce fichier est perdu, ou si `apk.mjs` demande les étapes 2, 5 et 6.

« Quiz'in Dev » est une appli à part : elle s'installe **à côté** de l'appli du store, sans toucher à ses badges. Le PC la fabrique avec les outils d'Android Studio, déjà présents. Rien n'est envoyé nulle part. Compte 20 à 40 minutes la première fois, moins ensuite (estimation).

**Sur le téléphone**
1. Réglages > « À propos du téléphone » (Samsung : puis « Informations sur le logiciel »). Touche 7 fois « Numéro de build ».
2. Réglages > « Options pour les développeurs » (parfois dans « Système »). Active « Débogage USB ». Xiaomi : active aussi « Installer via USB ».
3. Branche le câble, déverrouille l'écran et accepte « Autoriser le débogage USB ».

**Sur le PC, avant de commencer**
- Ferme Chrome, Edge, Discord, Deezer, VS Code et Android Studio : la fabrication peut demander 8 à 10 Go de mémoire (estimation), sur les 16 du PC.
- Arrête avec Ctrl+C toute fenêtre où tourne `npx expo start`.
- Garde 10 Go libres sur le disque et laisse le PC sur secteur.

Dans une **nouvelle** fenêtre PowerShell, toujours la même jusqu'au bout, une ligne à la fois :

1. Aller dans le dossier de l'appli :
   ```powershell
   cd C:\dev\quiz-in-recul\app
   ```
2. Choisir « Quiz'in Dev ». Sans cette ligne, l'appli prendrait le nom et l'identifiant du store :
   ```powershell
   $env:APP_VARIANT = "development"
   ```
3. Limiter la mémoire utilisée :
   ```powershell
   $env:GRADLE_OPTS = "-Dorg.gradle.parallel=false -Dorg.gradle.workers.max=2"
   ```
4. Vérifier le téléphone. Sa ligne doit finir par `device` ; avec `unauthorized`, accepte le message sur son écran :
   ```powershell
   & "$env:ANDROID_HOME\platform-tools\adb.exe" devices
   ```
5. Préparer le dossier `app\android` (Git l'ignore) :
   ```powershell
   npx expo prebuild --platform android --no-install
   ```
6. Contrôler l'identifiant. La réponse doit contenir `com.herocorp.quizin.dev`. **Sinon, arrête-toi** :
   ```powershell
   Select-String applicationId android\app\build.gradle
   ```
7. Fabriquer et installer. Choisis ton téléphone dans la liste, et garde-le déverrouillé à la fin :
   ```powershell
   npx expo run:android --no-bundler --device
   ```
   À la fin, « Quiz'in Dev » s'ouvre et peut dire qu'elle ne trouve pas le PC : c'est normal, il ne sert pas encore l'appli.
8. Vérifier l'installation. La réponse doit contenir `package:com.herocorp.quizin.dev`, et aussi `package:com.herocorp.quizin` si l'appli du store est là :
   ```powershell
   & "$env:ANDROID_HOME\platform-tools\adb.exe" shell pm list packages com.herocorp.quizin
   ```
9. Rendre la mémoire au PC :
   ```powershell
   .\android\gradlew.bat -p android --stop
   ```
10. Remettre `package.json`, que l'étape 5 a modifié :
    ```powershell
    git checkout -- package.json
    ```

Débranche le câble et ferme la fenêtre. Garde le dossier `app\android` : grâce à lui, le QR code de la partie H ouvre « Quiz'in Dev » et pas l'appli du store.

**Cet APK ne contient aucun réglage Firebase.** Le projet de test est choisi sur le PC, à l'étape H.1, et lu au lancement de `npx expo start`. Changer de projet, d'adresse ou de code ne demande donc pas d'autre fabrication.

| Problème | Solution |
|---|---|
| Le téléphone n'apparaît pas | Autre câble (certains ne font que charger), puis mode USB « Transfert de fichiers » |
| `INSTALL_FAILED_USER_RESTRICTED` | Refus du téléphone : active « Installer via USB », garde l'écran déverrouillé, refais 7 |
| Mémoire insuffisante, ou `Java heap space` | Ferme d'autres programmes, fais 9, puis refais 7 : le travail déjà fait est gardé |
| Autre erreur | Copie-moi les 30 dernières lignes et n'insiste pas |

Plan B si le PC n'y arrive pas : une fabrication par les serveurs d'Expo. Elle demande un réglage en plus pour rester à côté de l'appli du store : dis-le-moi, ne lance pas le profil `development` sur ton téléphone.

## H. Secours : essai servi par le PC

Seulement avec l'APK relié au PC (partie F), et tous les appareils sur le **même Wi-Fi**.

1. Brancher le PC sur le projet de test. La commande affiche l'adresse des joueurs :
   ```powershell
   cd C:\dev\quiz-in-recul
   node scripts/test-project/blur.mjs quiz-in-test --reglages
   ```
2. Lancer l'appli et le site des joueurs, dans cette même fenêtre. Laisse-la ouverte :
   ```powershell
   cd app
   npx expo start --clear
   ```
   Si Windows demande d'autoriser Node.js, accepte pour les **réseaux privés**.
3. Lancer la TV, dans une **deuxième** fenêtre PowerShell. Laisse-la ouverte aussi :
   ```powershell
   cd C:\dev\quiz-in-recul\receiver
   npx vite --mode test --port 5183 --strictPort
   ```
4. Sur le téléphone de l'hôte, ouvre « Quiz'in Dev » (pas « Quiz'in ») et touche l'adresse du PC sous « Development servers ». Si elle n'y est pas, scanne le QR code de la première fenêtre. La première ouverture prend une à deux minutes, puis le tutoriel s'affiche : c'est une appli neuve, touche « Passer ».
5. Crée une partie de Blur avec les quatre thèmes et 10 images : le code s'affiche.
6. Dans Chrome sur le PC, ouvre cette adresse avec ce code, puis F11 pour le plein écran. Clique une fois sur la page pour autoriser le son :
   ```
   http://localhost:5183/?code=CODE
   ```
7. Les joueurs scannent le **QR code de la TV** : pendant l'essai, il mène au PC. Ne te sers pas de « Inviter » dans l'appli : ce QR code et ce lien mènent à la production.

À la fin, Ctrl+C dans les deux fenêtres, puis :
```powershell
cd C:\dev\quiz-in-recul
node scripts/test-project/blur.mjs --fin
```

| Problème | Solution |
|---|---|
| Le téléphone n'ouvre pas l'adresse | Même Wi-Fi ? Données mobiles coupées ? Pare-feu Windows : Node.js autorisé en réseau privé ? Sinon, refais H.1 avec l'autre adresse proposée (`--ip=…`), puis relance les deux fenêtres |
| « Partie introuvable » sur la TV | Vérifie que l'adresse commence par `localhost:5183`, pas 5173 |
| Blur est grisé sur l'hôte | L'appli n'est pas branchée au projet de test : refais H.1, puis H.2 |
| Le QR code ouvre l'appli du store | Le dossier `app\android` manque : passe par « Development servers » dans « Quiz'in Dev » |
| « Quiz'in Dev » s'ouvre puis affiche une erreur rouge | Copie-moi le message, ne refais pas la partie G |
