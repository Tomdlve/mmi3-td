import SendFollowConfirmationJob from '#jobs/send_follow_confirmation_job'
import Movie from '#models/movie'
import MovieFollow from '#models/movie_follow'
import type { HttpContext } from '@adonisjs/core/http'

export default class MovieFollowsController {
  /**
   * Permet à l'utilisateur connecté de suivre un film à venir.
   */
  async store({ params, auth, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const movie = await Movie.findOrFail(params.id)

    // Vérification côté serveur si un film est déjà sorti
    if (!movie.isUpcoming) {
      return response.badRequest({ error: 'Impossible de suivre un film déjà sorti.' })
    }

    // On vérifie si le suivi existe déjà
    const existing = await MovieFollow.query()
      .where('userId', user.id)
      .where('movieId', movie.id)
      .first()

    if (!existing) {
      await MovieFollow.create({
        userId: user.id,
        movieId: movie.id,
      })

      // On met l'e-mail de confirmation dans la file
      await SendFollowConfirmationJob.dispatch({
        userId: user.id,
        movieId: movie.id,
      })
    }

    session.flash('success', `Vous serez averti à la sortie de "${movie.title}".`)
    return response.redirect().back()
  }

  /**
   * l'utilisateur connecté peut ne plus suivre un film.
   */
  async destroy({ params, auth, response, session }: HttpContext) {
    const user = auth.getUserOrFail()
    const movie = await Movie.findOrFail(params.id)

    await MovieFollow.query().where('userId', user.id).where('movieId', movie.id).delete()

    session.flash('success', `Vous ne suivez plus "${movie.title}".`)
    return response.redirect().back()
  }
}