import Movie from '#models/movie'
import { mapTmdbMovie } from '#services/movie_mapper'
import tmdb, { type TmdbMovie } from '#services/tmdb_service'
import { DateTime } from 'luxon'

// Limite raisonnable du nombre de pages à récupérer sur TMDB
const MAX_PAGES = 5

export class UpcomingMoviesService {
  /**
   * Importe les prochaines sorties en salle en France depuis TMDB.
   * Ne garde que les films qui sortent aujourd'hui ou plus tard,
   * et met à jour ceux déjà présents en base (aucun doublon).
   */
  async import() {
    // Date du jour au format YYYY-MM-DD (heure de Paris)
    const today = DateTime.now().setZone('Europe/Paris').toISODate()!

    // Map par tmdbId pour éviter les doublons entre deux pages TMDB
    const movies = new Map<number, TmdbMovie>()

    for (let page = 1; page <= MAX_PAGES; page++) {
      const response = await tmdb.upcoming(page)

      for (const movie of response.results) {
        // On garde uniquement les films dont la sortie est aujourd'hui ou dans le futur
        if (movie.release_date && movie.release_date >= today) {
          movies.set(movie.id, movie)
        }
      }

      // On arrête la boucle si on a atteint la dernière page disponible chez TMDB
      if (page >= response.total_pages) {
        break
      }
    }

    let created = 0
    let updated = 0

    // Upsert : met à jour le film s'il existe déjà en base, sinon le crée
    for (const tmdbMovie of movies.values()) {
      const data = mapTmdbMovie(tmdbMovie)
      const existing = await Movie.findBy('tmdbId', data.tmdbId)

      if (existing) {
        existing.merge(data)
        await existing.save()
        updated++
      } else {
        await Movie.create(data)
        created++
      }
    }

    return { created, updated }
  }
}

export default new UpcomingMoviesService()