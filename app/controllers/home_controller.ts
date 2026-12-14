import Movie from '#models/movie'
import MovieTransformer from '#transformers/movie_transformer'
import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * Minimum amount of TMDB votes required for a movie to show up in the
 * "top rated" rail, so a single enthusiastic voter cannot push a movie
 * to the top of the list.
 */
const MIN_VOTES_FOR_TOP_RATED = 500

export default class HomeController {
  async index({ inertia }: HttpContext) {
    // Date du jour (heure de Paris) pour séparer les films déjà sortis des films à venir
    const today = DateTime.now().setZone('Europe/Paris').toSQLDate()!

    const [featured, popular, newest, topRated, upcoming] = await Promise.all([
      // Bannière "À l'affiche" : uniquement des films déjà sortis
      Movie.query()
        .whereNotNull('backdropPath')
        .whereNotNull('releaseDate')
        .where('releaseDate', '<=', today)
        .orderBy('popularity', 'desc')
        .first(),

      Movie.query().orderBy('popularity', 'desc').offset(1).limit(6),

      Movie.query()
        .whereNotNull('releaseDate')
        .where('releaseDate', '<=', today)
        .orderBy('releaseDate', 'desc')
        .limit(6),

      Movie.query()
        .where('voteCount', '>=', MIN_VOTES_FOR_TOP_RATED)
        .orderBy('voteAverage', 'desc')
        .limit(6),

      // Rail "Prochainement au cinéma" : 6 films à venir, du plus proche au plus lointain
      Movie.query()
        .whereNotNull('releaseDate')
        .where('releaseDate', '>', today)
        .orderBy('releaseDate', 'asc')
        .limit(6),
    ])

    return inertia.render('home', {
      featured: MovieTransformer.transform(featured),
      popular: MovieTransformer.transform(popular).useVariant('toSummary'),
      newest: MovieTransformer.transform(newest).useVariant('toSummary'),
      topRated: MovieTransformer.transform(topRated).useVariant('toSummary'),
      upcoming: MovieTransformer.transform(upcoming).useVariant('toSummary'),
    })
  }
}