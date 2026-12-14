# Ciné-Club

Projet de TP AdonisJS (MMI3) autour d'un catalogue de films relié à l'API TMDB, avec gestion de files de tâches (`@adonisjs/queue`, driver `database`), synchronisation planifiée et import des prochaines sorties France.

## Lancer le projet en local

```bash
npm install
node ace generate:key
node ace migration:run
node ace db:seed
```

Pensez à renseigner les variables dans `.env` (token TMDB et `QUEUE_DRIVER=database`).

Pour lancer le serveur web :
```bash
npm run dev
```

Dans un deuxième terminal, pour démarrer le worker qui traite la file dédiée aux tâches TMDB :
```bash
node ace queue:work --queue=tmdb
```

## Commandes manuelles

### Synchroniser le catalogue (`movies:sync`)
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

### Importer les prochaines sorties France (`movies:upcoming`)
- Importer tout de suite les prochaines sorties en salle (`region=FR`) :
  ```bash
  node ace movies:upcoming
  ```
- Confier l'import au worker :
  ```bash
  node ace movies:upcoming --queue
  ```

## Planification automatique

Les tâches sont déclarées dans `start/scheduler.ts` (heure de Paris `Europe/Paris`) avec des identifiants fixes pour éviter tout doublon au redémarrage du serveur :
- **02h30** : import des prochaines sorties (`import-upcoming-movies-nightly`)
- **03h00** : synchronisation complète du catalogue (`sync-all-movies-nightly`)

Pour vérifier les tâches planifiées en base :
```bash
node ace queue:scheduler:list
```

## Fichiers ajoutés pour le TP

- `app/services/tmdb_service.ts` : appels à TMDB (`popular`, `upcoming`, `details`).
- `app/services/movie_mapper.ts` : conversion unique TMDB -> modèle `Movie`, partagée entre le seeder, la synchro et l'import `upcoming`.
- `app/services/movie_sync_service.ts` : mise à jour d'un film uniquement si au moins un champ a changé.
- `app/services/upcoming_movies_service.ts` : import paginé et upsert des prochaines sorties FR (date >= aujourd'hui).
- `app/jobs/` : `sync_movie_job.ts`, `sync_all_movies_job.ts` et `import_upcoming_movies_job.ts` sur la file `tmdb`.
- `commands/` : `movies_sync.ts` et `movies_upcoming.ts`.
- `docs/ia/` : notes sur mes échanges et choix techniques avec l'IA.