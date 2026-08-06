import { useRef, useState } from 'react'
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
  /** Bumps on every new search / clear so late responses cannot clobber UI. */
  const requestIdRef = useRef(0)

  async function runSearch(
    term: string,
    options?: { announce?: boolean; silence?: boolean },
  ) {
    const next = term.trim()
    if (!next) return

    const requestId = ++requestIdRef.current

    if (options?.silence !== false) {
      silence()
    }
    setError(null)
    setSearched(true)

    const cached = getCachedSearch(next)
    if (cached) {
      // Instant path — no loading flash, no network.
      if (requestId !== requestIdRef.current) return
      setLoading(false)
      setResponse(cached)
      if (options?.announce !== false && voiceEnabled && voiceSupported) {
        announceResults(cached, next, speakText)
      }
      return
    }

    // Drop the previous animal immediately so Dog never flashes under Rhino.
    setResponse(EMPTY)
    setLoading(true)

    try {
      const nextResponse = await searchAnimals(next)
      if (requestId !== requestIdRef.current) return

      setResponse(nextResponse)

      if (options?.announce !== false && voiceEnabled && voiceSupported) {
        announceResults(nextResponse, next, speakText)
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return
      setResponse(EMPTY)
      setError(err instanceof Error ? err.message : 'Search failed.')
      if (voiceEnabled && voiceSupported) {
        void speakText('Search failed. Please try again.')
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false)
      }
    }
  }

  /** Drop results + ignore any in-flight response (keeps the typed query). */
  function resetResults() {
    requestIdRef.current += 1
    setResponse(EMPTY)
    setSearched(false)
    setLoading(false)
    setError(null)
  }

  function clearSearch() {
    resetResults()
    setQuery('')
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
    resetResults,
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
