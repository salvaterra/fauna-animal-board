import { CURATED_ANIMALS, type CuratedAnimal } from '../data/curatedAnimals'

type CuratedAnimalGridProps = {
  activeQuery?: string
  onSelect: (animal: CuratedAnimal) => void
}

export function CuratedAnimalGrid({
  activeQuery = '',
  onSelect,
}: CuratedAnimalGridProps) {
  const active = activeQuery.trim().toLowerCase()

  return (
    <section className="browse" aria-labelledby="browse-heading">
      <div className="browse__intro">
        <h2 id="browse-heading">Browse</h2>
        <p>Pick an animal for a fast search</p>
      </div>

      <div className="browse__grid" role="list">
        {CURATED_ANIMALS.map((animal, index) => {
          const isActive = active === animal.query.toLowerCase()
          return (
            <button
              key={animal.id}
              type="button"
              role="listitem"
              className={`browse__item${isActive ? ' is-active' : ''}`}
              style={{ animationDelay: `${0.03 * index}s` }}
              onClick={() => onSelect(animal)}
            >
              <span className="browse__icon" aria-hidden="true">
                <svg
                  viewBox={animal.viewBox || '0 0 64 64'}
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d={animal.icon} fill="currentColor" />
                </svg>
              </span>
              <span className="browse__label">{animal.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
