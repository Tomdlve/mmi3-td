import type Movie from '#models/movie'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class MovieTransformer extends BaseTransformer<Movie> {
  /**
   * Données légères utilisées pour les listes et les rails de la page d'accueil.
   */
  toSummary() {
    return {
      id: this.resource.id, 
      title: this.resource.title,
      posterUrl: this.resource.posterUrl,
      releaseYear: this.resource.releaseYear,
      releaseDate: this.resource.releaseDate?.toISODate() ?? null,
      voteAverage: this.resource.voteAverage,
    }
  }

  toObject() {
    return {
      ...this.toSummary(), // on récupère les données du film
      tmdbId: this.resource.tmdbId, //id tmdb
      originalTitle: this.resource.originalTitle, // titre original
      overview: this.resource.overview, // synopsis
      backdropUrl: this.resource.backdropUrl, //url de l'image de fond
      voteCount: this.resource.voteCount, // nombre de vote
      originalLanguage: this.resource.originalLanguage, // langue orginale 
      isUpcoming: this.resource.isUpcoming, // si le film n'est pas encore sorti
    }
  }
}