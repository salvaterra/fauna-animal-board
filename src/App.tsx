import { startTransition, useEffect, useState } from 'react'
import {
  SUGGESTED_ANIMALS,
  getAnimalDetail,
  searchAnimals,
} from './api/animals'
import { AnimalDetailModal } from './components/AnimalDetail'
import { AnimalGrid } from './components/AnimalGrid'
import { SearchBar } from './components/SearchBar'
import type { Animal, AnimalDetail } from './types'
import './App.css'

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1474511320723-9a95fa167537?auto=format&fit=crop&w=2000&q=80'

export default function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Animal[]>([])
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detail, setDetail] = useState<AnimalDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  async function runSearch(term: string) {
    const next = term.trim()
    if (!next) return

    setLoading(true)
    setError(null)
    setSearched(true)

    try {
      const animals = await searchAnimals(next)
      startTransition(() => {
        setResults(animals)
      })
      requestAnimationFrame(() => {
        document.getElementById('results')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })
    } catch (err) {
      setResults([])
      setError(err instanceof Error ? err.message : 'Search failed.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (selectedId == null) return

    let cancelled = false
    setDetailLoading(true)
    setDetailError(null)
    setDetail(null)

    getAnimalDetail(selectedId)
      .then((data) => {
        if (!cancelled) setDetail(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(
            err instanceof Error ? err.message : 'Unable to load animal.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedId])

  return (
    <div className="app">
      <header className="hero">
        <div className="hero__media" aria-hidden="true">
          <img
            src={HERO_IMAGE}
            alt=""
            fetchPriority="high"
          />
          <div className="hero__scrim" />
        </div>

        <div className="hero__content">
          <h1 className="brand">
            Fau<span>na</span>
          </h1>
          <p className="hero__headline">Find any animal. See it clearly.</p>
          <p className="hero__lede">
            Search the living world and browse real photographs from naturalists
            everywhere.
          </p>

          <SearchBar
            value={query}
            loading={loading}
            onChange={setQuery}
            onSubmit={() => runSearch(query)}
          />

          <div className="suggestions" aria-label="Suggested searches">
            {SUGGESTED_ANIMALS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setQuery(suggestion)
                  void runSearch(suggestion)
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>

          <p className="credit">Photos via iNaturalist · Hero: Unsplash</p>
        </div>
      </header>

      {(searched || loading) && (
        <main className="results" id="results">
          <div className="results__header">
            <h2>
              {loading
                ? 'Searching…'
                : results.length
                  ? `Results for “${query.trim()}”`
                  : 'No animals found'}
            </h2>
            {!loading && results.length > 0 && (
              <p>{results.length} with photographs</p>
            )}
          </div>

          {error && <p className="status status--error">{error}</p>}

          {loading && (
            <div className="grid" aria-hidden="true">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="skeleton" />
              ))}
            </div>
          )}

          {!loading && !error && results.length === 0 && searched && (
            <p className="status">
              Try a common name or scientific name — like “red panda” or
              “Panthera”.
            </p>
          )}

          {!loading && results.length > 0 && (
            <AnimalGrid
              animals={results}
              onSelect={(animal) => setSelectedId(animal.id)}
            />
          )}
        </main>
      )}

      {selectedId != null && (
        <AnimalDetailModal
          detail={detail}
          loading={detailLoading}
          error={detailError}
          onClose={() => {
            setSelectedId(null)
            setDetail(null)
            setDetailError(null)
          }}
        />
      )}
    </div>
  )
}
