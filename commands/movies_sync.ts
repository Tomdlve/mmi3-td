import SyncAllMoviesJob from '#jobs/sync_all_movies_job'
import SyncMovieJob from '#jobs/sync_movie_job'
import Movie from '#models/movie'
import movieSyncService from '#services/movie_sync_service'
import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

export default class MoviesSync extends BaseCommand {
  static commandName = 'movies:sync'
  static description = 'Synchronise un film ou tout le catalogue avec TMDB'

  // startApp: true est indispensable pour accéder à Lucid (Movie) et @adonisjs/queue
  static options: CommandOptions = {
    startApp: true,
  }

  // Argument optionnel : l'ID local du film (ex: node ace movies:sync 42)
  @args.string({ description: 'Identifiant local du film à synchroniser', required: false })
  declare id?: string

  // Flag --queue : délègue la synchro du film au worker au lieu de la faire tout de suite
  @flags.boolean({ description: 'Met le job en file pour le worker' })
  declare queue: boolean

  // Flag --all : lance la synchronisation complète du catalogue
  @flags.boolean({ description: 'Met en file la synchronisation de tous les films' })
  declare all: boolean

  /**
   * Formate une valeur pour le tableau et tronque les textes trop longs (ex: synopsis).
   */
  formatValue(value: unknown) {
    if (value === null || value === undefined) {
      return '—'
    }

    const text = String(value)
    if (text.length > 60) {
      return text.slice(0, 57) + '...'
    }

    return text
  }

  async run() {
    // Cas 1 : synchronisation complète du catalogue (--all)
    if (this.all) {
      await SyncAllMoviesJob.dispatch({})
      this.logger.success('Synchronisation complète du catalogue mise en file (file tmdb).')
      return
    }

    // Cas 2 : ni ID ni --all -> erreur + code de sortie non nul
    if (!this.id) {
      this.logger.error('Veuillez indiquer un ID de film ou utiliser --all.')
      this.exitCode = 1
      return
    }

    // Vérification que l'ID est bien un nombre valide et que le film existe en base
    const movieId = Number(this.id)
    if (Number.isNaN(movieId)) {
      this.logger.error(`Identifiant invalide : "${this.id}".`)
      this.exitCode = 1
      return
    }

    const movie = await Movie.find(movieId)
    if (!movie) {
      this.logger.error(`Aucun film trouvé avec l'identifiant #${movieId}.`)
      this.exitCode = 1
      return
    }

    // Cas 3 : mise en file d'un seul film (--queue)
    if (this.queue) {
      await SyncMovieJob.dispatch({ movieId: movie.id })
      this.logger.success(`Synchronisation du film "${movie.title}" (#${movie.id}) mise en file.`)
      return
    }

    // Cas 4 : synchronisation immédiate d'un seul film
    const changes = await movieSyncService.sync(movie)

    // Si TMDB renvoie 404 (le service retourne null) -> erreur + code de sortie non nul
    if (changes === null) {
      this.logger.error(
        `Le film "${movie.title}" (#${movie.id}, TMDB ${movie.tmdbId}) est introuvable sur TMDB.`
      )
      this.exitCode = 1
      return
    }

    // Si aucun champ n'a changé -> message explicite (pas de tableau vide)
    if (changes.length === 0) {
      this.logger.info(`Le film "${movie.title}" (#${movie.id}) est déjà à jour.`)
      return
    }

    // Affichage du tableau récapitulatif des changements
    this.logger.success(
      `Film "${movie.title}" (#${movie.id}) mis à jour (${changes.length} champ(s) modifié(s)) :`
    )

    const table = this.ui.table()
    table.head(['Champ', 'Ancienne valeur', 'Nouvelle valeur'])

    for (const change of changes) {
      table.row([
        change.field,
        this.formatValue(change.oldValue),
        this.formatValue(change.newValue),
      ])
    }

    table.render()
  }
}