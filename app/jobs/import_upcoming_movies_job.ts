import upcomingMoviesService from '#services/upcoming_movies_service'
import logger from '@adonisjs/core/services/logger'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

interface ImportUpcomingMoviesPayload {}

/**
 * Job qui importe les prochaines sorties cinéma (FR) sur la file dédiée 'tmdb'.
 */
export default class ImportUpcomingMoviesJob extends Job<ImportUpcomingMoviesPayload> {
  static options: JobOptions = {
    queue: 'tmdb',
    retry: {
      maxRetries: 3,
      backoff: exponentialBackoff({ baseDelay: '5s' }),
    },
  }

  async execute() {
    const { created, updated } = await upcomingMoviesService.import()
    logger.info(`Import prochaines sorties terminé : ${created} ajouté(s), ${updated} mis à jour`)
  }

  async failed(error: Error) {
    logger.error(`Échec de l'import des prochaines sorties : ${error.message}`)
  }
}