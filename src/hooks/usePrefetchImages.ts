import { useEffect } from 'react'
import { prefetchTopImages } from '../lib/imageCache'

/** Prefetch image URLs whenever the list identity changes. */
export function usePrefetchImages(urls: readonly string[]) {
  useEffect(() => {
    prefetchTopImages(urls)
  }, [urls])
}
