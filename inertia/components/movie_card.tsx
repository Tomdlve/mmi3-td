import { type Data } from '@generated/data'
import { Link } from '@adonisjs/inertia/react'

type MovieCardProps = {
  movie: Data.Movie.Variants['toSummary']
  showReleaseDate?: boolean
}

/**
 * Formate une date ISO (ex: "2026-12-09") en français en toutes lettres ("9 décembre 2026").
 */
function formatFrenchDate(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00`)
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export default function MovieCard({ movie, showReleaseDate = false }: MovieCardProps) {
  return (
    <Link route="movies.show" routeParams={{ id: movie.id }}>
      {movie.posterUrl ? (
        <img src={movie.posterUrl} alt={movie.title} loading="lazy" />
      ) : (
        <div className="poster-placeholder">Pas d&apos;affiche</div>
      )}
      <h3>{movie.title}</h3>
      {showReleaseDate && movie.releaseDate ? (
        <p>Sortie le {formatFrenchDate(movie.releaseDate)}</p>
      ) : (
        <p>
          {movie.releaseYear ?? '—'} · {movie.voteAverage.toFixed(1)}/10
        </p>
      )}
    </Link>
  )
}