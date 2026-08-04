import type { Animal } from '../types'

type AnimalGridProps = {
  animals: Animal[]
  onSelect: (animal: Animal) => void
}

export function AnimalGrid({ animals, onSelect }: AnimalGridProps) {
  return (
    <div className="grid" role="list">
      {animals.map((animal) => (
        <button
          key={animal.id}
          type="button"
          className="animal"
          role="listitem"
          onClick={() => onSelect(animal)}
        >
          <img
            src={animal.photo!.mediumUrl}
            alt={animal.name}
            loading="lazy"
          />
          <div className="animal__meta">
            <h3>{animal.name}</h3>
            <p>{animal.scientificName}</p>
          </div>
        </button>
      ))}
    </div>
  )
}
