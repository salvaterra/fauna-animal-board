import { startTransition, useEffect, useState } from 'react'
import { getAnimalDetail, getPhotoDetail, searchAnimals } from './api/animals'
import { AnimalDetailModal } from './components/AnimalDetail'
import { AnimalGrid } from './components/AnimalGrid'
import { CuratedAnimalGrid } from './components/CuratedAnimalGrid'
import { SearchBar } from './components/SearchBar'
import {
  buildSearchAnnouncement,
  canSpeak,
  speak,
  stopSpeaking,
} from './lib/tts'
import type {
  AnimalDetail,
  PhotoDetail,
  PhotoResult,
  SearchResponse,
  SearchResult,
} from './types'
import './App.css'

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1474511320723-9a95fa167537?auto=format&fit=crop&w=2000&q=80'

const VOICE_KEY = 'fauna-voice-enabled'

const EMPTY: SearchResponse = {
  mode: 'species',
  query: '',
  speciesQuery: '',
  species: [],
  photos: [],
}

function readVoicePreference(): boolean {
  if (typeof window === 'undefined') return true
  const stored = window.localStorage.getItem(VOICE_KEY)
  if (stored === null) return true
  return stored === '1'
}

type Selection =
  | { kind: 'species'; id: string }
  | { kind: 'photo'; photo: PhotoResult }

export default function App() {
  const [query, setQuery] = useState('')
  const [response, setResponse] = useState<SearchResponse>(EMPTY)
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [voiceEnabled, setVoiceEnabled] = useState(readVoicePreference)
  const [voiceSupported] = useState(() => canSpeak())

  const [selection, setSelection] = useState<Selection | null>(null)
  const [detail, setDetail] = useState<AnimalDetail | null>(null)
  const [photoDetail, setPhotoDetail] = useState<PhotoDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  useEffect(() => {
    return () => stopSpeaking()
  }, [])

  function setVoice(next: boolean) {
    setVoiceEnabled(next)
    window.localStorage.setItem(VOICE_KEY, next ? '1' : '0')
    if (!next) stopSpeaking()
  }

  async function runSearch(term: string) {
    const next = term.trim()
    if (!next) return

    stopSpeaking()
    setLoading(true)
    setError(null)
    setSearched(true)

    try {
      const nextResponse = await searchAnimals(next)
      startTransition(() => {
        setResponse(nextResponse)
      })
      requestAnimationFrame(() => {
        document.getElementById('results')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      })

      if (voiceEnabled && voiceSupported) {
        const top = nextResponse.species[0]
        const announcement = buildSearchAnnouncement({
          query: nextResponse.query,
          mode: nextResponse.mode,
          animalName: top?.name,
          scientificName: top?.scientificName,
          description: top?.description,
          photoCount: nextResponse.photos.length,
        })
        void speak(announcement)
      }
    } catch (err) {
      setResponse(EMPTY)
      setError(err instanceof Error ? err.message : 'Search failed.')
      if (voiceEnabled && voiceSupported) {
        void speak('Search failed. Please try again.')
      }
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
        : getPhotoDetail(selection.photo).then((data) => {
            if (!cancelled) setPhotoDetail(data)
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

  function onSelect(result: SearchResult) {
    if (result.kind === 'species') {
      setSelection({ kind: 'species', id: result.id })
    } else {
      setSelection({ kind: 'photo', photo: result })
    }
  }

  const total = response.species.length + response.photos.length
  const isScene = response.mode === 'scene'
  const topName = response.species[0]?.name

  return (
    <div className="app">
      <header className="hero">
        <div className="hero__media" aria-hidden="true">
          <img src={HERO_IMAGE} alt="" fetchPriority="high" />
          <div className="hero__scrim" />
        </div>

        <div className="hero__content">
          <h1 className="brand">
            Fau<span>na</span>
          </h1>
          <p className="hero__headline">Find any animal. See it clearly.</p>
          <p className="hero__lede">
            Search by name or scene — or tap an animal below for a fast start.
          </p>

          <div className="search-row">
            <SearchBar
              value={query}
              loading={loading}
              onChange={setQuery}
              onSubmit={() => runSearch(query)}
            />
            {voiceSupported && (
              <button
                type="button"
                className={`voice-toggle${voiceEnabled ? ' is-on' : ''}`}
                aria-pressed={voiceEnabled}
                aria-label={
                  voiceEnabled
                    ? 'Mute spoken search results'
                    : 'Enable spoken search results'
                }
                title={voiceEnabled ? 'Voice on' : 'Voice off'}
                onClick={() => setVoice(!voiceEnabled)}
              >
                <span aria-hidden="true" className="voice-toggle__glyph">
                  {voiceEnabled ? 'On' : 'Off'}
                </span>
                <span>Voice</span>
              </button>
            )}
          </div>

          <p className="credit">
            Animals via Wikidata & iNaturalist · Photos from their Wikipedia /
            iNaturalist pages
            {voiceSupported ? ' · Results are spoken aloud' : ''}
          </p>
        </div>
      </header>

      <CuratedAnimalGrid
        activeQuery={response.query || query}
        onSelect={(animal) => {
          setQuery(animal.query)
          void runSearch(animal.query)
        }}
      />

      {(searched || loading) && (
        <main className="results" id="results">
          <div className="results__header">
            <h2>
              {loading
                ? 'Searching…'
                : total
                  ? `Results for “${response.query}”`
                  : 'No animals found'}
            </h2>
            {!loading && total > 0 && (
              <p>
                {isScene
                  ? `Scene · photos of ${topName || response.speciesQuery}`
                  : 'Matched animal entities only'}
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

          {!loading && !error && total === 0 && searched && (
            <p className="status">
              No animal entity matched “{response.query || query}”. Try a
              species, breed, or scene like “lion running”.
            </p>
          )}

          {!loading && total > 0 && (
            <>
              {response.species.length > 0 && (
                <section className="results__section">
                  <div className="results__section-head">
                    <h3>Animals</h3>
                    <p>{response.species.length} matched</p>
                  </div>
                  <AnimalGrid
                    results={response.species}
                    onSelect={onSelect}
                  />
                </section>
              )}

              {response.photos.length > 0 && (
                <section className="results__section">
                  <div className="results__section-head">
                    <h3>Photographs</h3>
                    <p>
                      From {topName || response.speciesQuery}
                      {isScene ? ' · ranked for your scene' : ''}
                    </p>
                  </div>
                  <AnimalGrid
                    results={response.photos}
                    onSelect={onSelect}
                  />
                </section>
              )}
            </>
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
