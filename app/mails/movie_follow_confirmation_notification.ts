import type Movie from '#models/movie'
import type User from '#models/user'
import { BaseMail } from '@adonisjs/mail'

/**
 * prépare le mail de confirmation envoyé lorsqu'un utilisateur suit un film à venir.
 */
export default class MovieFollowConfirmationNotification extends BaseMail {
  constructor(
    private user: User,
    private movie: Movie
  ) {
    super()
  }

  prepare() { //prepare le mail
    const releaseDate = this.movie.releaseDate
      ? this.movie.releaseDate.setLocale('fr').toFormat('d LLLL yyyy')
      : 'prochainement'

    this.message // envoie le mail
      .to(this.user.email) // email de l'utilisateur
      .subject(`Confirmation : vous suivez "${this.movie.title}"`) //sujet du mail
      .text(
        `Bonjour,\n\n` +
          `Votre alerte pour le film "${this.movie.title}" est bien enregistrée.\n` +
          `Date de sortie prévue : ${releaseDate}.\n\n` +
          `Vous recevrez un e-mail le jour de sa sortie en salle.\n\n` +
          `À bientôt sur Ciné-club !`
      )
  }
}