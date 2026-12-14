import ImportUpcomingMoviesJob from '#jobs/import_upcoming_movies_job'
import SyncAllMoviesJob from '#jobs/sync_all_movies_job'

/**
 * Planification des tâches automatiques (@adonisjs/queue).
 * Ce fichier est chargé automatiquement au démarrage du serveur web
 * (déclaré dans adonisrc.ts sous "preloads").
 */

// 1. Import des prochaines sorties chaque nuit à 2h30 (avant la synchro de 3h00)
await ImportUpcomingMoviesJob.schedule({})
  .id('import-upcoming-movies-nightly')
  .cron('30 2 * * *')
  .timezone('Europe/Paris')
  .run()

// 2. Synchronisation complète du catalogue chaque nuit à 3h00 (heure de Paris)
// L'identifiant fixe (.id) évite tout doublon au redémarrage du serveur.
await SyncAllMoviesJob.schedule({})
  .id('sync-all-movies-nightly')
  .cron('0 3 * * *')
  .timezone('Europe/Paris')
  .run()