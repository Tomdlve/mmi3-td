import SyncMovieJob from '#jobs/sync_movie_job'
import Movie from '#models/movie'
import logger from '@adonisjs/core/services/logger'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

/**
 * Ce job n'a besoin d'aucun paramètre en entrée : il parcourt tout le catalogue.
 */
interface SyncAllMoviesPayload {}

/**
 * Job qui lance la synchronisation complète du catalogue.
 * Plutôt que de tout synchroniser dans un seul job, il met en file
 * un SyncMovieJob individuel pour chaque film de la base.
 */
export default class SyncAllMoviesJob extends Job<SyncAllMoviesPayload> {
  /**
   * Même file dédiée 'tmdb' + 3 tentatives avec délai croissant si la lecture en base échoue.
   */
  static options: JobOptions = {
    queue: 'tmdb',
    retry: {
      maxRetries: 3,
      backoff: exponentialBackoff({ baseDelay: '5s' }),
    },
  }

  /**
   * Récupère tous les IDs de films en base et met en file 1 job par film.
   */
  async execute() {
    // On sélectionne uniquement la colonne id (pas besoin de charger toutes les colonnes)
    const movies = await Movie.query().select('id')

    // Pour chaque film, on ajoute un SyncMovieJob dans la file 'tmdb'
    for (const movie of movies) {
      await SyncMovieJob.dispatch({ movieId: movie.id })
    }
  }

  /**
   * Appelée automatiquement si ce job échoue définitivement après tous ses retries.
   */
  async failed(error: Error) {
    logger.error(`Échec de la mise en file du catalogue : ${error.message}`)
  }
}