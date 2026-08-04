import { startTransition, useEffect, useState } from 'react'
import {
  SUGGESTED_ANIMALS,
  getAnimalDetail,
  getPhotoDetail,
  searchAnimals,
} from './api/animals'
import { AnimalDetailModal } from './components/AnimalDetail'
import { AnimalGrid } from './components/AnimalGrid'
import { SearchBar } from './components/SearchBar'
import type { AnimalDetail, PhotoDetail, SearchResult } from './types'
import './App.css'

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1474511320723-9a95fa167537?auto=format&fit=crop&w=2000&q=80'

type Selection =
  | { kind: 'species'; id: number }
  | { kind: 'photo'; id: string; fallback: SearchResult & { kind: 'photo' } }

export default function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [selection, setSelection] = useState<Selection | null>(null)
  const [detail, setDetail] = useState<AnimalDetail | null>(null)
  const [photoDetail, setPhotoDetail] = useState<PhotoDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  async function runSearch(term: string) {
    const next = term.trim()
    if (!next) return

    setLoading(true)
    setError(null)
    setSearched(true)

    try {
      const nextResults = await searchAnimals(next)
      startTransition(() => {
        setResults(nextResults)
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
    if (!selection) return

    let cancelled = false
    setDetailLoading(true)
    setDetailError(null)
    setDetail(null)
    setPhotoDetail(null)

    const load =
      selection.kind === 'species'
        ? getAnimalDetail(selection.id).then((data) => {
            if (!cancelled) setDetail(data)
          })
        : selection.id.startsWith('wiki-')
          ? Promise.resolve().then(() => {
              if (!cancelled) {
                setPhotoDetail({
                  ...selection.fallback,
                  description: null,
                })
              }
            })
          : getPhotoDetail(selection.id)
              .then((data) => {
                if (!cancelled) setPhotoDetail(data)
              })
              .catch(() => {
                if (!cancelled) {
                  setPhotoDetail({
                    ...selection.fallback,
                    description: null,
                  })
                }
              })

    load
      .catch((err) => {
        if (!cancelled) {
          setDetailError(
            err instanceof Error ? err.message : 'Unable to load result.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selection])

  const photoCount = results.filter((item) => item.kind === 'photo').length
  const speciesCount = results.filter((item) => item.kind === 'species').length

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
            Search names or scenes — try “lion running” — and browse real
            photographs from the wild.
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

          <p className="credit">Photos via Openverse & iNaturalist · Hero: Unsplash</p>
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
              <p>
                {photoCount > 0 && speciesCount > 0
                  ? `${photoCount} photos · ${speciesCount} species`
                  : `${results.length} with photographs`}
              </p>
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
              Try a name or a scene — like “red panda”, “lion running”, or
              “eagle flying”.
            </p>
          )}

          {!loading && results.length > 0 && (
            <AnimalGrid
              results={results}
              onSelect={(result) => {
                if (result.kind === 'species') {
                  setSelection({ kind: 'species', id: result.id })
                } else {
                  setSelection({ kind: 'photo', id: result.id, fallback: result })
                }
              }}
            />
          )}
        </main>
      )}

      {selection != null && (
        <AnimalDetailModal
          detail={detail}
          photoDetail={photoDetail}
          loading={detailLoading}
          error={detailError}
          onClose={() => {
            setSelection(null)
            setDetail(null)
            setPhotoDetail(null)
            setDetailError(null)
          }}
        />
      )}
    </div>
  )
}
