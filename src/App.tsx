import { useState } from 'react'
import { AacBoard } from './components/AacBoard'
import { AnimalDetailModal } from './components/AnimalDetail'
import { MessageBar } from './components/MessageBar'
import { SearchPanel } from './components/SearchPanel'
import { SearchResults } from './components/SearchResults'
import type { CuratedAnimal, AnimalCategory } from './data/curatedAnimals'
import { CATEGORIES, CURATED_ANIMALS } from './data/curatedAnimals'
import { useAnimalSearch } from './hooks/useAnimalSearch'
import { useSelectionDetail } from './hooks/useSelectionDetail'
import { useVoice } from './hooks/useVoice'
import { prefetchTopImages } from './lib/imageCache'
import './App.css'

prefetchTopImages(CURATED_ANIMALS.map((animal) => animal.image))

type AppView = 'board' | 'results'

export default function App() {
  const voice = useVoice()
  const search = useAnimalSearch({
    voiceEnabled: voice.voiceEnabled,
    voiceSupported: voice.voiceSupported,
    speakText: voice.speakText,
    silence: voice.silence,
  })
  const detail = useSelectionDetail(voice.speakText, voice.voiceEnabled)

  const [view, setView] = useState<AppView>('board')
  const [message, setMessage] = useState('')
  const [activeAnimalId, setActiveAnimalId] = useState<string | null>(null)
  const [category, setCategory] = useState<AnimalCategory>('all')
  const [searchOpen, setSearchOpen] = useState(false)

  function openResults() {
    setSearchOpen(false)
    setView('results')
  }

  function backToBoard() {
    setSearchOpen(false)
    setView('board')
    detail.clearSelection()
    // Drop stale results / in-flight lookups so the next animal cannot mix in.
    search.resetResults()
  }

  function onPickAnimal(animal: CuratedAnimal) {
    openResults()
    setActiveAnimalId(animal.id)
    setMessage(animal.speak)
    search.setQuery(animal.query)

    // Speak on the tap gesture first (iOS). Skip runSearch's silence so it
    // does not cancel the utterance we just queued.
    if (voice.voiceEnabled && voice.voiceSupported) {
      void voice.speakText(animal.speak)
    }
    void search.runSearch(animal.query, { announce: false, silence: false })
  }

  function onClear() {
    voice.silence()
    setMessage('')
    setActiveAnimalId(null)
    search.clearSearch()
  }

  function onTypedSearch() {
    const q = search.query.trim()
    if (!q) return
    openResults()
    setMessage(q)
    setActiveAnimalId(null)
    void search.runSearch(q)
  }

  return (
    <div className="app">
      <div
        className="app-shell app-shell--board"
        hidden={view !== 'board'}
        inert={view !== 'board' ? true : undefined}
      >
        <header className="aac-top">
          <h1 className="aac-brand">
            Anthony’s <span>Zoo</span>
          </h1>
          <button
            type="button"
            className="aac-search"
            aria-label="Search"
            aria-expanded={searchOpen}
            aria-controls="animal-search-sheet"
            onClick={() => setSearchOpen((open) => !open)}
          >
            <svg
              className="aac-search__icon"
              viewBox="0 0 24 24"
              width="28"
              height="28"
              aria-hidden="true"
              focusable="false"
            >
              <circle
                cx="10.5"
                cy="10.5"
                r="6.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
              />
              <path
                d="M15.5 15.5 L20.5 20.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <MessageBar
          text={message}
          speaking={voice.speaking}
          voiceEnabled={voice.voiceEnabled}
          onSpeak={() => void voice.speakText(message)}
          onClear={onClear}
          onToggleVoice={() => voice.setVoice(!voice.voiceEnabled)}
        />

        <div
          className="aac-folders"
          role="tablist"
          aria-label="Animal groups"
        >
          {CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={category === item.id}
              className={`aac-folder${category === item.id ? ' is-active' : ''}`}
              onClick={() => setCategory(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <SearchPanel
          open={searchOpen}
          value={search.query}
          loading={search.loading}
          onClose={() => setSearchOpen(false)}
          onChange={search.setQuery}
          onSubmit={onTypedSearch}
        />

        <div className="board-fill">
          <AacBoard
            category={category}
            activeId={activeAnimalId}
            onSelect={onPickAnimal}
          />
        </div>
      </div>

      <div
        className="app-shell app-shell--results"
        hidden={view !== 'results'}
        inert={view !== 'results' ? true : undefined}
      >
        <SearchResults
          response={search.response}
          loading={search.loading}
          searched={search.searched}
          error={search.error}
          onBack={backToBoard}
          onSelect={detail.onSelect}
        />
      </div>

      {detail.selection != null && (
        <AnimalDetailModal
          detail={detail.detail}
          photoDetail={detail.photoDetail}
          loading={detail.detailLoading}
          error={detail.detailError}
          onClose={detail.clearSelection}
        />
      )}
    </div>
  )
}
