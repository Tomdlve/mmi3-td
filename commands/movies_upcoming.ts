import ImportUpcomingMoviesJob from '#jobs/import_upcoming_movies_job'
import upcomingMoviesService from '#services/upcoming_movies_service'
import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

export default class MoviesUpcoming extends BaseCommand {
  static commandName = 'movies:upcoming'
  static description = 'Importe les prochaines sorties cinéma (France) depuis TMDB'

  // startApp: true pour accéder à la base (Lucid) et à @adonisjs/queue
  static options: CommandOptions = {
    startApp: true,
  }

  // Flag --queue : confie l'import au worker au lieu de l'exécuter immédiatement
  @flags.boolean({ description: 'Met le job en file pour le worker' })
  declare queue: boolean

  async run() {
    if (this.queue) {
      await ImportUpcomingMoviesJob.dispatch({})
      this.logger.success('Import des prochaines sorties mis en file (file tmdb).')
      return
    }

    const { created, updated } = await upcomingMoviesService.import()
    this.logger.success(
      `Prochaines sorties importées : ${created} ajouté(s), ${updated} mis à jour.`
    )
  }
}