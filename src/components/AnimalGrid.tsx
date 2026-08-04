import type { SearchResult } from '../types'

type AnimalGridProps = {
  results: SearchResult[]
  onSelect: (result: SearchResult) => void
}

/** Turn filenames / underscore titles into readable card text. */
function displayTitle(value: string, max = 48): string {
  const cleaned = value
    .replace(/^File:/i, '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (cleaned.length <= max) return cleaned
  return `${cleaned.slice(0, max - 1).trimEnd()}…`
}

export function AnimalGrid({ results, onSelect }: AnimalGridProps) {
  if (results.length === 0) return null

  return (
    <div className="grid" role="list">
      {results.map((result) => {
        const title = displayTitle(result.name)
        const subtitle = displayTitle(result.scientificName, 42)

        return (
          <button
            key={`${result.kind}-${result.id}`}
            type="button"
            className="animal"
            role="listitem"
            title={result.name}
            onClick={() => onSelect(result)}
          >
            <img
              src={result.photo.mediumUrl}
              alt={result.name}
              loading="lazy"
            />
            <div className="animal__meta">
              <h3>{title}</h3>
              <p>{subtitle}</p>
            </div>
          </button>
        )
      })}
    </div>
  )
}
