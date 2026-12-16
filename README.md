# Ciné-Club - TP AdonisJS

README pour le TP (étapes 1 à 8). J'explique ce que j'ai fait, ce que j'ai compris et les problèmes que j'ai pu avoir et une clarification sur l'utilisation de l'IA dans le projet

## Lancer le projet

Il faut installer les paquets, créer la clé, lancer les migrations et remplir la base :

```bash
npm install
node ace generate:key
node ace migration:run
node ace db:seed
```

Dans le fichier `.env`, il faut bien penser à mettre la clé API TMDB et `QUEUE_DRIVER=database`.

Pour lancer le site :

```bash
npm run dev
```
Après ça; il faut lancer un deuxieme terminal, pour lancer le worker qui traite les jobs TMDB :

```bash
node ace queue:work --queue=tmdb
```

Les commandes qui ont été créés  :
- `node ace movies:sync <id>` : met à jour un film tout de suite et affiche les modifs
- `node ace movies:sync <id> --queue` : envoie la mise à jour au worker
- `node ace movies:sync --all` : met tout le catalogue en file
- `node ace movies:upcoming` : importe les prochaines sorties en France
- `node ace movies:upcoming --queue` : pareil mais via le worker

## démarche

### Installer `@adonisjs/queue`
- Il fallait mettre en place une file de tâches en base de données et garder une file à part pour TMDB.
- J'ai lancé `node ace add @adonisjs/queue` puis `node ace configure @adonisjs/queue` en choisissant `database`. Ça a créé `config/queue.ts`, `start/scheduler.ts` et la migration pour les tables de la file, et ça a mit à jour `adonisrc.ts`, `start/env.ts` et `package.json`.
- C'est quand j'ai voulu faire le `add` ça a planté et j'ai eu le message d'erreur `codemods.createDirectory is not a function`, l'IA m'a d'abord dit de créer tous les fichiers à la main. Mais je me suis dit que Adonis été dôté de plusieurs commande permettant facilement de créer les fichiers qu'il fallait, et je lui ai donc demandé s'il n'y avait pas plus simple, et finalement relancer juste `node ace configure @adonisjs/queue` a tout fait tout seul.
- Pour vérifier, j'ai fait `node ace migration:run` puis `node ace queue:work --queue=tmdb`. Le worker a démarré sans erreur (il y avait juste un warning `No jobs found` parce que `app/jobs/` était encore vide mais comme je n'étais pas encore à cette étape, j'ai considéré que je pouvais ne pas y prêter attention pour l'instant.

### synchro d'un film avec TMDB
- pour le détail d'un film sur TMDB, comparer avec ce qu'on a déjà en base, sauvegarder uniquement si quelque chose a changé, et ne pas copier-coller la conversion TMDB -> `Movie` entre le seeder et la synchro.

- `app/services/tmdb_service.ts` : ajout de `details(tmdbId)` qui appelle `movie/{id}`.
- `app/services/movie_mapper.ts` : une seule fonction `mapTmdbMovie()` pour convertir les champs TMDB pour `Movie`.
- `database/seeders/movie_seeder.ts` : modifié pour appeler `mapTmdbMovie()` au lieu de refaire l'objet à la main.
- `app/services/movie_sync_service.ts` : compare les champs un par un, fait `movie.save()` seulement si au moins un champ change, et renvoie la liste des changements.
-  L'IA avait sorti un truc super compliqué avec `Object.keys(...) as Array<keyof MovieAttributes>` et plein de types, que je n'arrivait pas à comprendre. Je lui ai dit que c'était trop compliqué pour moi et que je voulais qu'il me donne quelque chose de plus simple et lisible pour moi. On a refait ça avec une petite fonction `checkChange` champ par champ, et pour `releaseDate` on compare avec `toISODate()` parce que deux dates ne sont jamais égales avec `===`.
- J'ai relancé `node ace db:seed` et `npm run typecheck` .

### les jobs de synchro
- Il fallait créer deux jobs sur la file, un pour mettre à jour un seul film (`SyncMovieJob`) et un pour mettre en file tout le catalogue (`SyncAllMoviesJob`), le tout en essayant de géreer les erreurs.

- `app/jobs/sync_movie_job.ts` : sur la file `tmdb`, avec `maxRetries: 4` et `exponentialBackoff({ baseDelay: '5s' })`.
- `app/jobs/sync_all_movies_job.ts` : récupère tous les `id` des films et fait un `SyncMovieJob.dispatch` par film.

- L'IA voulait mettre de la gestion d'erreur avec des `try / catch` et des `HTTPError` dans le job pour la 404. J'ai refusé parce que je n'avais pas vu la gestion d'erreurs avec `try / catch` comme ça et je voulais rester sur des `if` simples. Du coup on a mis `throwHttpErrors: false` sur `ky` dans `tmdb_service.ts` pour renvoyer `null` en cas de 404, et un simple `if (changes === null)` dans le job. J'ai aussi demandé à l'IA de rajouter des commentaires dans les jobs pour que je sache bien ce que chaque bout de code fait surtout ce que je ne comprennais pas bien.
- J'ai relancé `node ace queue:work --queue=tmdb` et cette fois le warning `No jobs found` avait disparu, donc le worker voyait bien mes jobs.

### planifier la synchro à 3h du matin
-  Il fallait que la synchro complète tourne toute seule chaque nuit à 3h heure de Paris, que ce soit dans le code, et que redémarrer le serveur ne crée pas de doublon.
- Dans `start/scheduler.ts`, j'ai mis `SyncAllMoviesJob.schedule({})` avec `.id('sync-all-movies-nightly')`, `.cron('0 3 * * *')` et `.timezone('Europe/Paris')`. Grâce à `.id(...)`, si le serveur redémarre, il met juste à jour la même ligne en base au lieu d'en recréer une.
- Pour tester sans attendre 3h du matin, j'ai mis `.every('10s')` temporairement comme proposé par l'IA. Au début je croyais que ça ne faisait rien parce que le terminal du worker restait vide, mais en fait il tourne en silence quand il n'y a pas d'erreur.
- Je l'ai vérifié avec `.every('10s')`, j'ai lancé `npm run dev` et `node ace queue:work --queue=tmdb`, puis `node ace queue:scheduler:list` : `Run Count` était monté à 5. Après j'ai remis `.cron('0 3 * * *')`, redémarré `npm run dev` deux fois et revérifié avec `queue:scheduler:list` : il n'y avait qu'une seule ligne, calée sur `02:00:00Z` (donc 3h heure de Paris).

### la commande `movies:sync`
- Pour synchroniser un film tout de suite avec un tableau des modifs, ou l'envoyer en file avec `--queue`, ou tout lancer avec `--all`, avec des messages clairs et un code d'erreur si ça ne marche pas.
- Création de `commands/movies_sync.ts` avec `startApp: true`, l'argument `id` qui est optionnel, `--queue`, `--all`, `formatValue()` pour couper les synopsis trop longs, donc ceux qui sont au-dessus de 60 caractères, et la gestion d'erreur avec `this.ui.table()` et `this.exitCode = 1` en cas d'erreur.
- L'IA a vu que je n'avais pas encore mis à jour `tmdb_service.ts` et `movie_sync_service.ts` avec le retour `null` pour la 404, donc on les a mis à jour en même temps pour que la commande gère bien un film absent de TMDB.
-  j'ai vérifié avec:
  - `node ace movies:sync 1` -> m'a bien affiché que le film est déjà à jour (pas de tableau vide).
  - `node ace movies:sync 1 --queue` et `node ace movies:sync --all` -> messages de succès.
  - `node ace movies:sync` et `node ace movies:sync 999999` -> erreur affichée et `echo $?` a renvoyé `1`.

### importer les prochaines sorties
-  Il fallait récupérer les films qui vont bientôt sortir en France (`movie/upcoming` avec `region=FR`), garder seulement ceux à partir d'aujourd'hui, éviter les doublons, planifier ça avant 3h du matin, ajouter `node ace movies:upcoming` et réutiliser le même code dans le seeder.
- `app/services/tmdb_service.ts` : ajout de `upcoming(page)` avec `region: 'FR'`.
- `app/services/upcoming_movies_service.ts` : lit 5 pages max, met à jour si le film existe déjà sinon le crée, et compte les ajouts / mises à jour.
- `app/jobs/import_upcoming_movies_job.ts` est un job sur la file `tmdb`.
- `start/scheduler.ts`est ajouté à 2h30 (`30 2 * * *`, `Europe/Paris`) pour tourner avant la synchro de 3h.
- `commands/movies_upcoming.ts` commande Ace avec `--queue`.
- `database/seeders/movie_seeder.ts` appel `upcomingMoviesService.import()` à la fin.
- J'avais fait des erreurs dans les noms de fichiers (`upcoming_movies_services.ts` et `import_upcoming_movies_jobs.ts` avec un `s` en trop, et j'avais mis `movies_upcoming.ts` dans `app/controllers/` au lieu de `commands/`). L'IA m'a pointé les 3 erreurs et après renommage tout marchait. J'ai aussi demandé à l'IA de m'expliquer oute la logique derrière cette mise en queue car ça pouvait être complexe
- **Comment j'ai vérifié** :
  - Avant import : 4 films.
  - 1er `node ace movies:upcoming` : `43 ajouté(s), 3 mis à jour`.
  - Après import (`sqlite3`) : 48 films.
  - 2e `node ace movies:upcoming` : `0 ajouté(s), 46 mis à jour` (donc pas de doublon).
  - `node ace queue:scheduler:list` : j'ai bien vu les 2 tâches (2h30 et 3h00).

### " Prochainement au cinéma " sur l'accueil
- Maintenant que toute la logique était faite, il fallait maintenant afficher 6 films à venir du plus proche au plus loin sur la page d'accueil, avec la date en français à la place de l'année et la note, et ne jamais mettre un film pas encore sorti dans la bannière « À l'affiche ».

- `app/transformers/movie_transformer.ts` : ajouté `releaseDate` dans `toSummary()`.
- `app/controllers/home_controller.ts` : filtré `featured` sur `releaseDate <= today` et ajouté la requête `upcoming` (`releaseDate > today`, triée en `asc`, `limit(6)`).
- `inertia/components/movie_card.tsx` : ajouté `showReleaseDate` + formatage de date en français avec `Intl.DateTimeFormat`.
- `inertia/components/movie_rail.tsx` : ajouté les props `showAllLink` et `showReleaseDate` (le rail se cachait déjà tout seul si `movies.length === 0`).
- `inertia/pages/home.tsx` : ajouté le rail « Prochainement au cinéma » sans toucher aux autres.
- Pour l'aide avec l'IA, pas grand-chose à changer sur cette étape, `Intl.DateTimeFormat` évite d'installer un paquet en plus donc j'ai gardé ça.
- J'ai lancé `npm run dev` (ça a bien regénéré les fichiers `@generated/data`), regardé le rendu sur `http://localhost:3333` et lancé `npm run typecheck`.


### suivre un film à venir et mail de confirmation
- installer`@adonisjs/mail` en SMTP, créer une table pour relier un utilisateur et un film suivi, ajouter les routes et le bouton sur la fiche film, et envoyer un mail de confirmation en passant par la file `mails` pour ne pas bloquer la requête HTTP.
- `database/migrations/..._create_movie_follows_table.ts` et `app/models/movie_follow.ts`, table `movie_follows` avec `user_id` et `movie_id`.
- `app/models/movie.ts` et `app/transformers/movie_transformer.ts`, on met un getter `isUpcoming` écrit à un seul endroit, utilisé par le contrôleur et envoyé à la vue.
- `app/mails/movie_follow_confirmation_notification.ts` et `app/jobs/send_follow_confirmation_job.ts`, e-mail de confirmation envoyé en arrière-plan sur la file `mails`.
- `app/controllers/movie_follows_controller.ts` et `start/routes.ts` `POST` et `DELETE` sur `movies/:id/follow` avec un middleware, et refus côté serveur si le film est déjà sorti.
- `app/controllers/movies_controller.ts` et `inertia/pages/movies/show.tsx` permet d'afficher " M'avertir à la sortie " ou " Ne plus suivre " uniquement si l'utilisateur est connecté et que le film est à venir.
- Avec l'IA, j'ai d'abord demandé comment tester l'envoi de mail avec MailDev avant de tout relier avec le site, on a fait un test rapide dans `node ace repl` pour être sûr que le SMTP marchait bien.
- J'ai vérifié en lançant MailDev (`npx maildev`), `npm run dev` et `node ace queue:work --queue=tmdb,mails` : connecté sur un film à venir le bouton passe bien à " Ne plus suivre " et le mail arrive dans MailDev, et même en coupant MailDev le clic ne fait pas planter la page, le mail sera juste envoyé au prochain démarrage de maildev


## Mon `AGENTS.md`
J'ai mis les règles du TP dans `AGENTS.md` (AdonisJS, SQLite, `@adonisjs/queue`, file `tmdb`, fuseau `Europe/Paris`, pas toucher au `.env`, jamais faire de `git commit`).
J'y ai surtout ajouté la règle "mode accompagnement uniquement", l'IA n'a pas le droit de modifier mes fichiers ni de lancer de commandes dans le terminal. Comme ça c'est moi qui crée les fichiers, copie/comprends le code et lance tous les tests, il m'envoie donc ainsi une explication de chaque étape, le tout très bien commenté, commentaire que je laisse dans le code pour bien m'imprégner de ce qu'il me donne.
Pendant le TP, `npm run typecheck` affichait aussi 2 erreurs déjà présentes dans le dépôt (`reviews_controller.ts` et `api_provider.ts`). L'IA m'a proposé de les corriger mais j'ai choisi de ne pas y toucher pour rester uniquement sur ce qui est demandé dans le TP.

### Skills IA
Je n'ai pas créé de skill pour ce TP parce que `AGENTS.md` suffisait déjà pour tout cadrer sur ce projet.
Si j'avais dû en créer une, j'aurais pu faire une skill de fin d'étape qui vérifie mes noms de fichiers (ça m'aurait évité mes `s` en trop dans `jobs` et `services`)

## questions 

### Pourquoi une file de tâches et une file `tmdb` dédiée ?
Avec une file et un worker à part, le serveur web n'est pas bloqué quand on fait plein d'appels vers l'API TMDB, et si un appel échoue on peut le retenter automatiquement plus tard. Le `database` permet de stocker ça dans notre SQLite.
Avoir une file `tmdb` séparée évite qu'une grosse synchro de 100 films bloque tout autre action sur le site.

### Pourquoi un job par film plutôt qu'une boucle dans un seul job ?
- Si TMDB plante sur un film, on ne retente que ce film-là au lieu de recommencer toute la boucle depuis le début.
- Le worker peut traiter plusieurs films en même temps, c'est beaucoup plus rapide.
- Un seul job qui boucle sur tout le catalogue risquerait de dépasser le temps limite ou de bloquer la file, surtout s'il itère sur un film "à l'infini"
- Dans les logs, on voit directement quel film a posé problème.

## Ce qui m'a posé problème

Dès l'étape 1, `node ace add @adonisjs/queue` a planté avec `TypeError: codemods.createDirectory is not a function`.
Au début je ne savais pas d'où ça venait et je pensais supprimer `package-lock.json` comme il avait été suggérer par le professeur, ou tout faire à la main. En allant voir dans `node_modules/@adonisjs/core`, j'ai vu que la version `7.7.2` qui venait d'être installée avait bien la méthode `createDirectory`, mais comme le processus Node avait démarré avec l'ancienne version encore en mémoire, il ne la trouvait pas.
En relançant juste `node ace configure @adonisjs/queue` dans une nouvelle commande, la bonne version a été chargée et tout s'est configuré sans erreur.