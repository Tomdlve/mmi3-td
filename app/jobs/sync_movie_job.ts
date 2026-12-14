import Movie from '#models/movie'
import movieSyncService from '#services/movie_sync_service'
import logger from '@adonisjs/core/services/logger'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

/**
 * Données envoyées au job lors de sa mise en file (dispatch).
 * Ici, on passe uniquement l'ID local du film à synchroniser.
 */
interface SyncMoviePayload {
  movieId: number
}

/**
 * Job qui met à jour un seul film en base à partir de TMDB.
 */
export default class SyncMovieJob extends Job<SyncMoviePayload> {
  /**
   * Configuration du job :
   * - queue: 'tmdb' -> range ce job dans la file dédiée aux tâches TMDB
   * - maxRetries: 4 -> en cas d'erreur (réseau, 5xx, 429), le worker réessaie jusqu'à 4 fois
   * - exponentialBackoff -> le délai d'attente augmente entre chaque tentative (5s, 10s, 20s, 40s...)
   */
  static options: JobOptions = {
    queue: 'tmdb',
    retry: {
      maxRetries: 4,
      backoff: exponentialBackoff({ baseDelay: '5s' }),
    },
  }

  /**
   * Méthode exécutée automatiquement par le worker quand il traite le job.
   */
  async execute() {
    // On récupère le film en base grâce à l'ID reçu dans le payload
    const movie = await Movie.find(this.payload.movieId)

    // Si le film a été supprimé de la base entre la mise en file et l'exécution,
    // on s'arrête proprement sans lever d'erreur
    if (!movie) {
      return
    }

    // On synchronise le film avec TMDB via notre service
    const changes = await movieSyncService.sync(movie)

    // Si le service renvoie null (film en 404 chez TMDB), on écrit un avertissement
    // dans les logs et on laisse le job se terminer sans réessayer
    if (changes === null) {
      logger.warn(`Film #${movie.id} (TMDB ${movie.tmdbId}) introuvable sur TMDB`)
    }
  }

  /**
   * Méthode appelée automatiquement si le job échoue définitivement
   * après avoir épuisé toutes ses tentatives de retry.
   */
  async failed(error: Error) {
    logger.error(`Échec de la synchronisation du film #${this.payload.movieId} : ${error.message}`)
  }
}