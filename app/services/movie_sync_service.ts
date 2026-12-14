import Movie from '#models/movie'
import { mapTmdbMovie } from '#services/movie_mapper'
import tmdb from '#services/tmdb_service'

export interface MovieChange {
  field: string
  oldValue: unknown
  newValue: unknown
}

export class MovieSyncService {
  /**
   * Met à jour un film à partir de TMDB uniquement si au moins un champ a changé.
   * Retourne null si le film est introuvable sur TMDB (404).
   */
  async sync(movie: Movie) {
    // Récupération des données à jour sur TMDB
    const tmdbMovie = await tmdb.details(movie.tmdbId)
    if (!tmdbMovie) {
      return null
    }

    const data = mapTmdbMovie(tmdbMovie)
    const changes: MovieChange[] = []

    // Compare l'ancienne et la nouvelle valeur d'une colonne et l'ajoute si différente
    const checkChange = (field: string, oldValue: unknown, newValue: unknown) => {
      if (oldValue !== newValue) {
        changes.push({ field, oldValue, newValue })
      }
    }

    // Vérification de chaque colonne issue de TMDB
    checkChange('title', movie.title, data.title)
    checkChange('originalTitle', movie.originalTitle, data.originalTitle)
    checkChange('overview', movie.overview, data.overview)
    checkChange('posterPath', movie.posterPath, data.posterPath)
    checkChange('backdropPath', movie.backdropPath, data.backdropPath)

    // Pour les dates Luxon, on compare le format texte YYYY-MM-DD (deux objets DateTime ne sont jamais ===)
    checkChange(
      'releaseDate',
      movie.releaseDate ? movie.releaseDate.toISODate() : null,
      data.releaseDate ? data.releaseDate.toISODate() : null
    )

    checkChange('voteAverage', movie.voteAverage, data.voteAverage)
    checkChange('voteCount', movie.voteCount, data.voteCount)
    checkChange('popularity', movie.popularity, data.popularity)
    checkChange('originalLanguage', movie.originalLanguage, data.originalLanguage)

    // Écriture conditionnelle : on n'enregistre en base que si au moins un champ a changé
    if (changes.length > 0) {
      movie.merge(data)
      await movie.save()
    }

    return changes
  }
}

export default new MovieSyncService()