import type { SearchResult } from '../types'

type AnimalGridProps = {
  results: SearchResult[]
  onSelect: (result: SearchResult) => void
}

export function AnimalGrid({ results, onSelect }: AnimalGridProps) {
  return (
    <div className="grid" role="list">
      {results.map((result) => (
        <button
          key={`${result.kind}-${result.id}`}
          type="button"
          className="animal"
          role="listitem"
          onClick={() => onSelect(result)}
        >
          <img
            src={result.photo.mediumUrl}
            alt={result.name}
            loading="lazy"
          />
          <div className="animal__meta">
            <h3>{result.name}</h3>
            <p>
              {result.kind === 'species'
                ? result.scientificName
                : result.scientificName}
            </p>
          </div>
        </button>
      ))}
    </div>
  )
}
