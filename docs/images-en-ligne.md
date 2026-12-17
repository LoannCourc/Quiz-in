# Mettre les images de Blur en ligne

Hébergeur : projet Cloudflare `quizin-images` (Workers avec fichiers statiques, pas Pages). Son adresse est écrite à un seul endroit : `content/images-host.json`. Sous-domaine Cloudflare changé ou domaine à toi : change cette valeur, puis relance `npm run images:build` et réimporte le catalogue.

## 1. Fabriquer le dossier

Dans `content/` :

```
npm run images:build
```

Résultat dans `C:\dev\images-publiees` :

```
images-publiees\
  _headers       réglages de cache et d'accès, lus par Cloudflare, jamais affichés
  credits.html   auteurs et licences
  images\        les images, nommées d'après leur contenu
```

Ne renomme rien et ne retire rien : une ancienne image peut encore servir au catalogue en ligne.

## 2. Envoyer, sans ligne de commande

Dans le tableau de bord Cloudflare, ouvre le projet `quizin-images` et lance un nouvel envoi de fichiers. Glisse **le dossier `C:\dev\images-publiees` lui-même**, toujours complet.

- Pas le dossier `images` seul : les adresses perdraient leur `/images/` et `_headers` manquerait.
- Chaque envoi crée une nouvelle version, qui contient seulement les fichiers envoyés. Un fichier oublié répond donc « introuvable ».

Cloudflare ne documente pas cet écran pour Workers. Le contrôle de l'étape 4 est donc obligatoire.

## 3. Envoyer avec Wrangler (au choix)

Aucun fichier de configuration. Dans un terminal, depuis n'importe quel dossier :

```
npx wrangler@latest login
npx wrangler@latest deploy --name quizin-images --assets C:\dev\images-publiees --compatibility-date 2026-12-16
```

La première commande ouvre le navigateur, une seule fois. La seconde met en ligne tout de suite. Ajoute `--dry-run` à la fin pour essayer sans rien envoyer. Seuls les fichiers nouveaux sont transférés, mais le dossier doit rester complet.

## 4. Contrôler

`images:build` affiche à la fin une commande `curl.exe -I …`. Après l'envoi, elle doit répondre :

- `200` ;
- `cache-control: public, max-age=31536000, immutable` ;
- `access-control-allow-origin: *`.

| Réponse | Cause probable |
|---|---|
| `404` | Mauvais dossier envoyé : recommence avec `images-publiees` entier |
| `200` mais `max-age=0` | `_headers` n'a pas été pris en compte : envoie avec Wrangler (étape 3) |

N'importe le catalogue qu'ensuite : **les images d'abord, le catalogue après**.

## En cas d'erreur

Le tableau de bord garde les versions précédentes du projet : reviens à la dernière bonne, ou renvoie un dossier complet.

## Sources (lues le 16 décembre 2026)

- [`_headers` avec Workers](https://developers.cloudflare.com/workers/static-assets/headers/) : à la racine du dossier envoyé.
- [De Pages à Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/) : `_headers` pris en charge de la même façon.
- [Versions et fichiers](https://developers.cloudflare.com/workers/static-assets/direct-upload/) : chaque version doit lister tous ses fichiers, même inchangés.
- [Commande `wrangler deploy`](https://developers.cloudflare.com/workers/wrangler/commands/workers/).
- [Limites](https://developers.cloudflare.com/workers/platform/limits/) : 20 000 fichiers et 25 Mio par fichier.
- [`workers.dev`](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) : prévu pour les projets non critiques, Cloudflare conseille un domaine à soi en production.
