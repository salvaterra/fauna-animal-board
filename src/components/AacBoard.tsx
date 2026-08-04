import {
  CURATED_ANIMALS,
  type AnimalCategory,
  type CuratedAnimal,
} from '../data/curatedAnimals'
import { usePrefetchImages } from '../hooks/usePrefetchImages'
import { CachedImg } from './CachedImg'
import { useMemo } from 'react'

type AacBoardProps = {
  category: AnimalCategory
  activeId: string | null
  onSelect: (animal: CuratedAnimal) => void
}

export function AacBoard({ category, activeId, onSelect }: AacBoardProps) {
  const animals = useMemo(() => {
    if (category === 'all') return CURATED_ANIMALS
    return CURATED_ANIMALS.filter((animal) => animal.category === category)
  }, [category])

  const imageUrls = useMemo(
    () => animals.map((animal) => animal.image),
    [animals],
  )
  usePrefetchImages(imageUrls)

  return (
    <section className="aac-board" aria-label="Animal picture board">
      <div className="aac-grid" role="list">
        {animals.map((animal, index) => {
          const isActive = activeId === animal.id
          return (
            <button
              key={animal.id}
              type="button"
              role="listitem"
              className={`aac-btn${isActive ? ' is-active' : ''}`}
              onClick={() => onSelect(animal)}
            >
              <span className="aac-btn__image">
                <CachedImg src={animal.image} alt="" index={index} />
              </span>
              <span className="aac-btn__label">{animal.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
