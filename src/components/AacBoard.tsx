import { useMemo } from 'react'
import {
  CATEGORIES,
  CURATED_ANIMALS,
  type AnimalCategory,
  type CuratedAnimal,
} from '../data/curatedAnimals'

type AacBoardProps = {
  category: AnimalCategory
  activeId: string | null
  onCategoryChange: (category: AnimalCategory) => void
  onSelect: (animal: CuratedAnimal) => void
}

export function AacBoard({
  category,
  activeId,
  onCategoryChange,
  onSelect,
}: AacBoardProps) {
  const animals = useMemo(() => {
    if (category === 'all') return CURATED_ANIMALS
    return CURATED_ANIMALS.filter((animal) => animal.category === category)
  }, [category])

  return (
    <section className="aac-board" aria-label="Animal picture board">
      <div className="aac-folders" role="tablist" aria-label="Animal groups">
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={category === item.id}
            className={`aac-folder${category === item.id ? ' is-active' : ''}`}
            onClick={() => onCategoryChange(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="aac-grid" role="list">
        {animals.map((animal) => {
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
                <img src={animal.image} alt="" loading="lazy" />
              </span>
              <span className="aac-btn__label">{animal.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
