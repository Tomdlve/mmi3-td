import Movie from '#models/movie'
import MovieFollow from '#models/movie_follow'
import MovieTransformer from '#transformers/movie_transformer'
import type { HttpContext } from '@adonisjs/core/http'

export default class MoviesController {
  async index({ request, inertia }: HttpContext) {
    const page = request.input('page', 1)
    const search = request.input('search', '')

    const query = Movie.query().orderBy('popularity', 'desc')

    if (search) {
      query.whereLike('title', `%${search}%`)
    }

    const movies = await query.paginate(page, 25)

    return inertia.render('movies/index', {
      movies: MovieTransformer.paginate(movies.all(), movies.getMeta()).useVariant('toSummary'),
      search,
    })
  }

  async show({ params, auth, inertia }: HttpContext) {
    const movie = await Movie.findOrFail(params.id)

    // On vérifie si un utilisateur est connecté et s'il suit déjà ce film
    let isFollowing = false
    if (await auth.check()) {
      const follow = await MovieFollow.query()
        .where('userId', auth.user!.id)
        .where('movieId', movie.id)
        .first()

      isFollowing = follow !== null
    }

    return inertia.render('movies/show', {
      movie: MovieTransformer.transform(movie),
      isFollowing,
    })
  }
}