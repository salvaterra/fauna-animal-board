import { startTransition, useState } from 'react'
import { getCachedSearch, searchAnimals } from '../api/animals'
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
    options?: { announce?: boolean; silence?: boolean },
  ) {
    const next = term.trim()
    if (!next) return

    if (options?.silence !== false) {
      silence()
    }
    setError(null)
    setSearched(true)

    const cached = getCachedSearch(next)
    if (cached) {
      // Instant path — no loading flash, no network.
      setLoading(false)
      setResponse(cached)
      if (options?.announce !== false && voiceEnabled && voiceSupported) {
        announceResults(cached, next, speakText)
      }
      return
    }

    setLoading(true)

    try {
      const nextResponse = await searchAnimals(next)
      startTransition(() => {
        setResponse(nextResponse)
      })

      if (options?.announce !== false && voiceEnabled && voiceSupported) {
        announceResults(nextResponse, next, speakText)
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

function announceResults(
  response: SearchResponse,
  fallbackQuery: string,
  speakText: SpeakText,
) {
  const top = response.species[0]
  const announcement = top
    ? buildSearchAnnouncement({
        animalName: top.name,
        photoCount: response.photos.length,
        query: response.query,
      })
    : `No animal found for ${fallbackQuery}.`
  void speakText(announcement)
}
