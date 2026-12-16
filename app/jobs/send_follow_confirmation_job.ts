import MovieFollowConfirmationNotification from '#mails/movie_follow_confirmation_notification'
import Movie from '#models/movie'
import User from '#models/user'
import logger from '@adonisjs/core/services/logger'
import mail from '@adonisjs/mail/services/main'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'

interface SendFollowConfirmationPayload {
  userId: number
  movieId: number
}

/**
 * Envoie l'e-mail de confirmation via la file dédiée 'mails'.
 * donc la requete n'attend jamais le SMTP et une panne SMTP ne fait pas échouer le clic.
 */
export default class SendFollowConfirmationJob extends Job<SendFollowConfirmationPayload> {
  static options: JobOptions = {
    queue: 'mails',
    retry: {
      maxRetries: 4,
      backoff: exponentialBackoff({ baseDelay: '5s' }),
    },
  }

  async execute() {
    const user = await User.find(this.payload.userId)
    const movie = await Movie.find(this.payload.movieId)

    // Si l'utilisateur ou le film a été supprimé entre-temps, on arrête
    if (!user || !movie) {
      return
    }

    await mail.send(new MovieFollowConfirmationNotification(user, movie))
  }

  async failed(error: Error) { 
    logger.error(
      `Échec de l'envoi du mail de confirmation (user #${this.payload.userId}, film #${this.payload.movieId}) : ${error.message}`
    )
  }
}