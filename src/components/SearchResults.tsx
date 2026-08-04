import { AnimalGrid } from './AnimalGrid'
import type { SearchResponse, SearchResult } from '../types'

type SearchResultsProps = {
  response: SearchResponse
  loading: boolean
  searched: boolean
  error: string | null
  onSelect: (result: SearchResult) => void
}

export function SearchResults({
  response,
  loading,
  searched,
  error,
  onSelect,
}: SearchResultsProps) {
  if (!searched && !loading) return null

  const total = response.species.length + response.photos.length
  const topName = response.species[0]?.name

  return (
    <main className="results" id="results">
      <div className="results__header">
        <h2>
          {loading
            ? 'Loading pictures…'
            : total
              ? `Pictures of ${topName || response.query}`
              : 'No pictures found'}
        </h2>
        {!loading && total > 0 && <p>Tap a picture to look closer</p>}
      </div>

      {error && <p className="status status--error">{error}</p>}

      {loading && (
        <div className="grid" aria-hidden="true">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="skeleton" />
          ))}
        </div>
      )}

      {!loading && !error && total === 0 && searched && (
        <p className="status">
          Try another picture card, or open Search tools to type a name.
        </p>
      )}

      {!loading && total > 0 && (
        <>
          {response.photos.length > 0 && (
            <section className="results__section">
              <div className="results__section-head">
                <h3>Photographs</h3>
                <p>{response.photos.length}</p>
              </div>
              <AnimalGrid results={response.photos} onSelect={onSelect} />
            </section>
          )}

          {response.species.length > 1 && (
            <section className="results__section">
              <div className="results__section-head">
                <h3>More matches</h3>
                <p>{response.species.length}</p>
              </div>
              <AnimalGrid results={response.species} onSelect={onSelect} />
            </section>
          )}
        </>
      )}
    </main>
  )
}
