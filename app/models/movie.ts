import env from '#start/env'
import { MovieSchema } from '#database/schema'
import { DateTime } from 'luxon'

export default class Movie extends MovieSchema {
  get posterUrl(): string | null {
    return this.posterPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w500${this.posterPath}` : null
  }

  get backdropUrl(): string | null {
    return this.backdropPath ? `${env.get('TMDB_IMAGE_BASE_URL')}/w1280${this.backdropPath}` : null
  }

  get releaseYear(): number | null {
    return this.releaseDate ? this.releaseDate.year : null
  }

  /**
   * Source unique  le film n'est pas encore sorti
   * Utilisée à la fois côté serveur (contrôleur) et côté frontend (via MovieTransformer).
   */
  get isUpcoming(): boolean {
    if (!this.releaseDate) {
      return false
    }

    const today = DateTime.now().setZone('Europe/Paris').toISODate()!
    return this.releaseDate.toISODate()! > today
  }
}