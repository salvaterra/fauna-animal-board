import { useEffect, useRef } from 'react'
import { AnimalGrid } from './AnimalGrid'
import type { SearchResponse, SearchResult } from '../types'

type SearchResultsProps = {
  response: SearchResponse
  loading: boolean
  searched: boolean
  error: string | null
  onBack: () => void
  onSelect: (result: SearchResult) => void
}

export function SearchResults({
  response,
  loading,
  searched,
  error,
  onBack,
  onSelect,
}: SearchResultsProps) {
  const bodyRef = useRef<HTMLDivElement>(null)

  // New search → jump back to the top of results immediately.
  useEffect(() => {
    if (!loading) return
    const body = bodyRef.current
    if (body) body.scrollTop = 0
  }, [loading, response.query])

  const total = response.species.length + response.photos.length
  const topName = response.species[0]?.name
  const title = loading
    ? 'Loading pictures…'
    : total
      ? `Pictures of ${topName || response.query}`
      : searched
        ? 'No pictures found'
        : 'Looking up pictures…'

  return (
    <main className="results" id="results">
      <button
        type="button"
        className="results-back"
        onClick={onBack}
      >
        <span className="results-back__arrow" aria-hidden="true">
          ←
        </span>
        Back to board
      </button>

      <div className="results__header">
        <h2>{title}</h2>
        {!loading && total > 0 && <p>Tap a picture to look closer</p>}
      </div>

      <div className="results__body" ref={bodyRef}>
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
      </div>
    </main>
  )
}
