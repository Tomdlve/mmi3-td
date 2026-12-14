import SyncAllMoviesJob from '#jobs/sync_all_movies_job'

/**
 * Planification des tâches automatiques (@adonisjs/queue).
 * Ce fichier est chargé automatiquement au démarrage du serveur web
 * (déclaré dans adonisrc.ts sous "preloads").
 */

// Synchronisation complète du catalogue chaque nuit à 3h00 (heure de Paris).
// L'identifiant fixe (.id) garantit l'idempotence : si on redémarre le serveur,
// la planification existante est mise à jour au lieu d'être dupliquée.
await SyncAllMoviesJob.schedule({})
  .id('sync-all-movies-nightly')
  .cron('0 3 * * *')
  .timezone('Europe/Paris')
  .run()