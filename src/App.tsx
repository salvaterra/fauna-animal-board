import { startTransition, useEffect, useState } from 'react'
import { getAnimalDetail, getPhotoDetail, searchAnimals } from './api/animals'
import { AacBoard } from './components/AacBoard'
import { AnimalDetailModal } from './components/AnimalDetail'
import { AnimalGrid } from './components/AnimalGrid'
import { SearchPanel } from './components/SearchPanel'
import type { CuratedAnimal, AnimalCategory } from './data/curatedAnimals'
import { CURATED_ANIMALS } from './data/curatedAnimals'
import {
  buildSearchAnnouncement,
  canSpeak,
  speak,
  stopSpeaking,
} from './lib/tts'
import { prefetchTopImages } from './lib/imageCache'
import type {
  AnimalDetail,
  PhotoDetail,
  PhotoResult,
  SearchResponse,
  SearchResult,
} from './types'
import './App.css'

const VOICE_KEY = 'fauna-voice-enabled'

// Warm the first curated symbols as early as possible.
prefetchTopImages(CURATED_ANIMALS.map((animal) => animal.image))

const EMPTY: SearchResponse = {
  mode: 'species',
  query: '',
  speciesQuery: '',
  species: [],
  photos: [],
}

type Selection =
  | { kind: 'species'; id: string }
  | { kind: 'photo'; photo: PhotoResult }

function readVoicePreference(): boolean {
  if (typeof window === 'undefined') return true
  const stored = window.localStorage.getItem(VOICE_KEY)
  if (stored === null) return true
  return stored === '1'
}

export default function App() {
  const [query, setQuery] = useState('')
  const [response, setResponse] = useState<SearchResponse>(EMPTY)
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [voiceEnabled, setVoiceEnabled] = useState(readVoicePreference)
  const [voiceSupported] = useState(() => canSpeak())
  const [speaking, setSpeaking] = useState(false)
  const [message, setMessage] = useState('')
  const [activeAnimalId, setActiveAnimalId] = useState<string | null>(null)
  const [category, setCategory] = useState<AnimalCategory>('all')
  const [searchOpen, setSearchOpen] = useState(false)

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
    if (!next) {
      stopSpeaking()
      setSpeaking(false)
    }
  }

  async function speakText(text: string) {
    if (!voiceSupported || !voiceEnabled || !text.trim()) return
    setSpeaking(true)
    try {
      await speak(text, { rate: 0.88, pitch: 1 })
    } finally {
      setSpeaking(false)
    }
  }

  function scrollToResults() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const behavior: ScrollBehavior = reduceMotion ? 'auto' : 'smooth'

    const tryScroll = (triesLeft: number) => {
      const el = document.getElementById('results')
      if (!el) {
        if (triesLeft > 0) {
          requestAnimationFrame(() => tryScroll(triesLeft - 1))
        }
        return
      }

      // Use absolute document position so this stays correct when the user
      // already scrolled the page or the internal card grid.
      const scroller = document.scrollingElement ?? document.documentElement
      const top = el.getBoundingClientRect().top + scroller.scrollTop - 8
      scroller.scrollTo({ top: Math.max(0, top), behavior })
    }

    // Two frames: React commit + layout after .has-results unlocks overflow.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => tryScroll(16))
    })
  }

  // Re-run after loading flips — result height changes and prior scroll can miss.
  useEffect(() => {
    if (!searched && !loading) return
    scrollToResults()
  }, [searched, loading])

  async function runSearch(term: string, options?: { announce?: boolean }) {
    const next = term.trim()
    if (!next) return

    stopSpeaking()
    setSpeaking(false)
    setLoading(true)
    setError(null)
    setSearched(true)
    // Scroll is handled by the searched/loading effect so it tracks layout.

    try {
      const nextResponse = await searchAnimals(next)
      startTransition(() => {
        setResponse(nextResponse)
      })

      if (options?.announce !== false && voiceEnabled && voiceSupported) {
        const top = nextResponse.species[0]
        // Keep follow-up short after the button already spoke the word
        const announcement = top
          ? buildSearchAnnouncement({
              query: nextResponse.query,
              mode: nextResponse.mode,
              animalName: top.name,
              scientificName: top.scientificName,
              description: top.description,
              photoCount: nextResponse.photos.length,
            })
          : `No animal found for ${next}.`
        void speakText(announcement)
      }
    } catch (err) {
      setResponse(EMPTY)
      setError(err instanceof Error ? err.message : 'Search failed.')
      if (voiceEnabled && voiceSupported) {
        void speakText('Search failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  function onPickAnimal(animal: CuratedAnimal) {
    setActiveAnimalId(animal.id)
    setMessage(animal.speak)
    setQuery(animal.query)

    // Scroll and search on press; speak afterward so stopSpeaking in runSearch
    // does not cancel the AAC word.
    void runSearch(animal.query, { announce: false })
    if (voiceEnabled && voiceSupported) {
      void speakText(animal.speak)
    }
  }

  function onClear() {
    stopSpeaking()
    setSpeaking(false)
    setMessage('')
    setActiveAnimalId(null)
    setQuery('')
    setResponse(EMPTY)
    setSearched(false)
    setError(null)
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
      if (voiceEnabled) void speakText(result.name)
    } else {
      setSelection({ kind: 'photo', photo: result })
    }
  }

  const total = response.species.length + response.photos.length
  const topName = response.species[0]?.name

  return (
    <div className="app">
      <div className={`app-shell${searched || loading ? ' has-results' : ''}`}>
        <header className="aac-top">
          <h1 className="aac-brand">
            Fau<span>na</span>
          </h1>
          <p className="aac-help">Picture board for animals</p>
        </header>

        <SearchPanel
          open={searchOpen}
          value={query}
          loading={loading}
          message={message}
          speaking={speaking}
          voiceEnabled={voiceEnabled}
          category={category}
          onToggle={() => setSearchOpen((open) => !open)}
          onChange={setQuery}
          onSubmit={() => {
            if (!query.trim()) return
            setMessage(query.trim())
            setActiveAnimalId(null)
            void runSearch(query)
          }}
          onSpeak={() => void speakText(message)}
          onClear={onClear}
          onToggleVoice={() => setVoice(!voiceEnabled)}
          onCategoryChange={setCategory}
        />

        <AacBoard
          category={category}
          activeId={activeAnimalId}
          onSelect={(animal) => {
            void onPickAnimal(animal)
          }}
        />

        {(searched || loading) && (
          <main className="results" id="results">
            <div className="results__header">
              <h2>
                {loading
                  ? 'Loading pictures…'
                  : total
                    ? `Pictures of ${topName || response.query}`
                    : 'No pictures found'}
              </h2>
              {!loading && total > 0 && (
                <p>Tap a picture to look closer</p>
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
                Try another picture card, or open Search tools to type a name.
              </p>
            )}

            {!loading && total > 0 && (
              <>
                {response.photos.length > 0 && (
                  <section className="results__section">
                    <div className="results__section-head">
                      <h3>Photographs</h3>
                      <p>{response.photos.length}</p>
                    </div>
                    <AnimalGrid
                      results={response.photos}
                      onSelect={onSelect}
                    />
                  </section>
                )}

                {response.species.length > 1 && (
                  <section className="results__section">
                    <div className="results__section-head">
                      <h3>More matches</h3>
                      <p>{response.species.length}</p>
                    </div>
                    <AnimalGrid
                      results={response.species}
                      onSelect={onSelect}
                    />
                  </section>
                )}
              </>
            )}
          </main>
        )}
      </div>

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
