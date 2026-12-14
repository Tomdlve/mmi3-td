import Movie from '#models/movie'
import { mapTmdbMovie } from '#services/movie_mapper'
import tmdb, { type TmdbMovie } from '#services/tmdb_service'
import upcomingMoviesService from '#services/upcoming_movies_service'
import { BaseSeeder } from '@adonisjs/lucid/seeders'

const PAGES_TO_FETCH = 5

export default class extends BaseSeeder {
  async run() {
    /**
     * Le classement TMDB évolue entre deux appels : un même film peut donc
     * apparaître sur deux pages. On l'indexe par son identifiant TMDB, qui
     * est aussi la clé unique en base.
     */
    const movies = new Map<number, TmdbMovie>()

    for (let page = 1; page <= PAGES_TO_FETCH; page++) {
      for (const movie of await tmdb.popular(page)) {
        movies.set(movie.id, movie)
      }
    }

    // On réutilise la fonction unique de mapping TMDB -> Movie
    const payload = [...movies.values()].map((movie) => mapTmdbMovie(movie))

    await Movie.updateOrCreateMany('tmdbId', payload)

    // On importe aussi les prochaines sorties en réutilisant le même service
    await upcomingMoviesService.import()
  }
}