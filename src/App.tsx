import { useState } from 'react'
import { AacBoard } from './components/AacBoard'
import { AnimalDetailModal } from './components/AnimalDetail'
import { SearchPanel } from './components/SearchPanel'
import { SearchResults } from './components/SearchResults'
import type { CuratedAnimal, AnimalCategory } from './data/curatedAnimals'
import { CURATED_ANIMALS } from './data/curatedAnimals'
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
    // Synchronous view flip — do not wait on network or transitions.
    setView('results')
  }

  function backToBoard() {
    setView('board')
    detail.clearSelection()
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
            aria-label="Search tools"
            aria-expanded={searchOpen}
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

        <SearchPanel
          open={searchOpen}
          value={search.query}
          loading={search.loading}
          message={message}
          speaking={voice.speaking}
          voiceEnabled={voice.voiceEnabled}
          category={category}
          onToggle={() => setSearchOpen((open) => !open)}
          onChange={search.setQuery}
          onSubmit={() => {
            if (!search.query.trim()) return
            openResults()
            setMessage(search.query.trim())
            setActiveAnimalId(null)
            void search.runSearch(search.query)
          }}
          onSpeak={() => void voice.speakText(message)}
          onClear={onClear}
          onToggleVoice={() => voice.setVoice(!voice.voiceEnabled)}
          onCategoryChange={setCategory}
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
