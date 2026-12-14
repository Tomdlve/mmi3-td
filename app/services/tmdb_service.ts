import env from '#start/env'
import ky, { type KyInstance } from 'ky'

/**
 * Structure d'un film renvoyé par l'API TMDB.
 * https://developer.themoviedb.org/reference/movie-popular-list
 */
export interface TmdbMovie {
  id: number
  title: string
  original_title: string
  overview: string
  poster_path: string | null
  backdrop_path: string | null
  release_date: string
  vote_average: number
  vote_count: number
  popularity: number
  original_language: string
}

export class TmdbService {
  #client: KyInstance

  constructor() {
    // Création du client HTTP ky configuré avec l'URL TMDB et le token d'accès
    this.#client = ky.create({
      prefix: env.get('TMDB_BASE_URL'),
      headers: {
        Authorization: `Bearer ${env.get('TMDB_READ_ACCESS_TOKEN').release()}`,
        Accept: 'application/json',
      },
    })
  }

  /**
   * Récupère une page de films populaires (20 films par page).
   */
  async popular(page: number = 1): Promise<TmdbMovie[]> {
    const response = await this.#client
      .get('movie/popular', { searchParams: { page, language: 'fr-FR' } })
      .json<{ results: TmdbMovie[] }>()

    return response.results
  }

  /**
   * Récupère une page des prochaines sorties en salle en France (région FR).
   * https://developer.themoviedb.org/reference/movie-upcoming-list
   */
  async upcoming(page: number = 1) {
    return this.#client
      .get('movie/upcoming', { searchParams: { page, language: 'fr-FR', region: 'FR' } })
      .json<{ results: TmdbMovie[]; total_pages: number }>()
  }

  /**
   * Récupère le détail d'un film à partir de son ID TMDB (endpoint movie/{id}).
   * Retourne null si le film n'existe plus chez TMDB (404).
   */
  async details(tmdbId: number) {
    const response = await this.#client.get(`movie/${tmdbId}`, {
      searchParams: { language: 'fr-FR' },
      throwHttpErrors: false,
    })

    if (response.status === 404) {
      return null
    }

    if (!response.ok) {
      throw new Error(`Erreur TMDB (${response.status}) pour le film ${tmdbId}`)
    }

    return response.json<TmdbMovie>()
  }
}

export default new TmdbService()