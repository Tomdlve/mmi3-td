# Ciné-Club

Projet de TP AdonisJS (MMI3) autour d'un catalogue de films relié à l'API TMDB, avec gestion de files de tâches (`@adonisjs/queue`, `database`) et synchronisation planifiée.

## Lancer le projet en local

```bash
npm install
node ace generate:key
node ace migration:run
node ace db:seed
```

Renseigner les variables dans `.env` (token TMDB et `QUEUE_DRIVER=database`).

Pour lancer le serveur web :
```bash
npm run dev
```

Dans un deuxième terminal, pour démarrer le worker qui traite la file dédiée aux tâches TMDB :
```bash
node ace queue:work --queue=tmdb
```

## Synchroniser les films manuellement

- Mettre à jour un film tout de suite et voir le tableau des changements :
  ```bash
  node ace movies:sync <id>
  ```
- Mettre la mise à jour d'un film en file pour le worker :
  ```bash
  node ace movies:sync <id> --queue
  ```
- Lancer la synchronisation complète du catalogue (un job par film) :
  ```bash
  node ace movies:sync --all
  ```

## Planification automatique

La synchronisation complète est programmée dans `start/scheduler.ts` tous les jours à 3h00 via `@adonisjs/queue`. Elle possède un identifiant fixe (`sync-all-movies-nightly`) pour ne pas se dupliquer quand on redémarre le serveur.

Pour vérifier les tâches planifiées :
```bash
node ace queue:scheduler:list
```

## Fichiers ajoutés pour le TP

- `app/services/tmdb_service.ts` : appels à TMDB (`popular` et `details`).
- `app/services/movie_mapper.ts` : conversion unique TMDB -> modèle `Movie`, partagée entre le seeder et la synchro.
- `app/services/movie_sync_service.ts` : mise à jour d'un film uniquement si au moins un champ a changé.
- `app/jobs/sync_movie_job.ts` et `app/jobs/sync_all_movies_job.ts` : jobs sur la file `tmdb` avec retry progressif.
- `commands/movies_sync.ts` : commande Ace de synchronisation.
- `docs/ia/` : notes sur mes échanges et choix techniques avec l'IA.