import { useState } from 'react'
import { AacBoard } from './components/AacBoard'
import { AnimalDetailModal } from './components/AnimalDetail'
import { SearchPanel } from './components/SearchPanel'
import { SearchResults } from './components/SearchResults'
import type { CuratedAnimal, AnimalCategory } from './data/curatedAnimals'
import { CURATED_ANIMALS } from './data/curatedAnimals'
import { useAnimalSearch } from './hooks/useAnimalSearch'
import { useScrollToResults } from './hooks/useScrollToResults'
import { useSelectionDetail } from './hooks/useSelectionDetail'
import { useVoice } from './hooks/useVoice'
import { prefetchTopImages } from './lib/imageCache'
import './App.css'

prefetchTopImages(CURATED_ANIMALS.map((animal) => animal.image))

export default function App() {
  const voice = useVoice()
  const search = useAnimalSearch({
    voiceEnabled: voice.voiceEnabled,
    voiceSupported: voice.voiceSupported,
    speakText: voice.speakText,
    silence: voice.silence,
  })
  const detail = useSelectionDetail(voice.speakText, voice.voiceEnabled)

  const [message, setMessage] = useState('')
  const [activeAnimalId, setActiveAnimalId] = useState<string | null>(null)
  const [category, setCategory] = useState<AnimalCategory>('all')
  const [searchOpen, setSearchOpen] = useState(false)

  useScrollToResults(search.searched || search.loading)

  function onPickAnimal(animal: CuratedAnimal) {
    setActiveAnimalId(animal.id)
    setMessage(animal.speak)
    search.setQuery(animal.query)
    void search.runSearch(animal.query, { announce: false })
    if (voice.voiceEnabled && voice.voiceSupported) {
      void voice.speakText(animal.speak)
    }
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
        className={`app-shell${search.searched || search.loading ? ' has-results' : ''}`}
      >
        <header className="aac-top">
          <h1 className="aac-brand">
            Fau<span>na</span>
          </h1>
          <p className="aac-help">Picture board for animals</p>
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
            setMessage(search.query.trim())
            setActiveAnimalId(null)
            void search.runSearch(search.query)
          }}
          onSpeak={() => void voice.speakText(message)}
          onClear={onClear}
          onToggleVoice={() => voice.setVoice(!voice.voiceEnabled)}
          onCategoryChange={setCategory}
        />

        <AacBoard
          category={category}
          activeId={activeAnimalId}
          onSelect={onPickAnimal}
        />

        <SearchResults
          response={search.response}
          loading={search.loading}
          searched={search.searched}
          error={search.error}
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
