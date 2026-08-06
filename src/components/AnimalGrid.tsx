import { useMemo } from 'react'
import type { SearchResult } from '../types'
import { usePrefetchImages } from '../hooks/usePrefetchImages'
import { displayTitle } from '../lib/displayTitle'
import { CachedImg } from './CachedImg'

type AnimalGridProps = {
  results: SearchResult[]
  onSelect: (result: SearchResult) => void
}

export function AnimalGrid({ results, onSelect }: AnimalGridProps) {
  const imageUrls = useMemo(
    () => results.map((result) => result.photo.mediumUrl),
    [results],
  )
  usePrefetchImages(imageUrls)

  if (results.length === 0) return null

  return (
    <div className="grid" role="list">
      {results.map((result, index) => {
        const title = displayTitle(result.name)
        const subtitle = displayTitle(result.scientificName, 42)

        return (
          <button
            key={`${result.kind}-${result.id}-${result.photo.mediumUrl}`}
            type="button"
            className="animal"
            role="listitem"
            title={result.name}
            onClick={() => onSelect(result)}
          >
            <CachedImg
              src={result.photo.mediumUrl}
              fallbackSrc={result.photo.url}
              alt={result.name}
              index={index}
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
