import { useEffect, useState } from 'react'
import { getAnimalDetail, getPhotoDetail } from '../api/animals'
import type {
  AnimalDetail,
  PhotoDetail,
  PhotoResult,
  SearchResult,
} from '../types'

export type Selection =
  | { kind: 'species'; id: string }
  | { kind: 'photo'; photo: PhotoResult }

type SpeakText = (text: string) => void | Promise<void>

export function useSelectionDetail(speakText: SpeakText, voiceEnabled: boolean) {
  const [selection, setSelection] = useState<Selection | null>(null)
  const [detail, setDetail] = useState<AnimalDetail | null>(null)
  const [photoDetail, setPhotoDetail] = useState<PhotoDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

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

  function clearSelection() {
    setSelection(null)
    setDetail(null)
    setPhotoDetail(null)
    setDetailError(null)
  }

  return {
    selection,
    detail,
    photoDetail,
    detailLoading,
    detailError,
    onSelect,
    clearSelection,
  }
}
