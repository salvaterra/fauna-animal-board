import { startTransition, useState } from 'react'
import { searchAnimals } from '../api/animals'
import { buildSearchAnnouncement } from '../lib/tts'
import type { SearchResponse } from '../types'

const EMPTY: SearchResponse = {
  mode: 'species',
  query: '',
  speciesQuery: '',
  species: [],
  photos: [],
}

type SpeakText = (text: string) => void | Promise<void>

type UseAnimalSearchOptions = {
  voiceEnabled: boolean
  voiceSupported: boolean
  speakText: SpeakText
  silence: () => void
}

export function useAnimalSearch({
  voiceEnabled,
  voiceSupported,
  speakText,
  silence,
}: UseAnimalSearchOptions) {
  const [query, setQuery] = useState('')
  const [response, setResponse] = useState<SearchResponse>(EMPTY)
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function runSearch(
    term: string,
    options?: { announce?: boolean },
  ) {
    const next = term.trim()
    if (!next) return

    silence()
    setLoading(true)
    setError(null)
    setSearched(true)

    try {
      const nextResponse = await searchAnimals(next)
      startTransition(() => {
        setResponse(nextResponse)
      })

      if (options?.announce !== false && voiceEnabled && voiceSupported) {
        const top = nextResponse.species[0]
        const announcement = top
          ? buildSearchAnnouncement({
              animalName: top.name,
              photoCount: nextResponse.photos.length,
              query: nextResponse.query,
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

  function clearSearch() {
    setQuery('')
    setResponse(EMPTY)
    setSearched(false)
    setError(null)
  }

  return {
    query,
    setQuery,
    response,
    searched,
    loading,
    error,
    runSearch,
    clearSearch,
  }
}
