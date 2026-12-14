import { type TmdbMovie } from '#services/tmdb_service'
import { DateTime } from 'luxon'

/**
 * Source unique de conversion : transforme un film TMDB (snake_case)
 * en objet prêt pour le modèle Lucid Movie (camelCase).
 * Partagée entre le seeder, la synchronisation et l'import upcoming.
 */
export function mapTmdbMovie(movie: TmdbMovie) {
  return {
    tmdbId: movie.id,
    title: movie.title,
    originalTitle: movie.original_title || null,
    overview: movie.overview || null,
    posterPath: movie.poster_path,
    backdropPath: movie.backdrop_path,
    // Convertit la date ISO (ex: "2026-12-09") en DateTime Luxon, ou null si absente
    releaseDate: movie.release_date ? DateTime.fromISO(movie.release_date) : null,
    voteAverage: movie.vote_average,
    voteCount: movie.vote_count,
    popularity: movie.popularity,
    originalLanguage: movie.original_language || null,
  }
}