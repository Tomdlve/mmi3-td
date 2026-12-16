import { MovieFollowSchema } from '#database/schema'
import Movie from '#models/movie'
import User from '#models/user'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'

/**
 * suivi d'un film à venir par un utilisateur.
 * notifiedAt reste null tant que l'alerte du jour J n'a pas été envoyée.
 */
export default class MovieFollow extends MovieFollowSchema {
  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => Movie)
  declare movie: BelongsTo<typeof Movie>
}