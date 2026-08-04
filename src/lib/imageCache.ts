/** How many images to prefetch + load eagerly (above the fold). */
export const EAGER_IMAGE_COUNT = 10

const warmed = new Set<string>()
const inflight = new Map<string, Promise<void>>()

/**
 * Warm the browser HTTP cache via Image() only.
 * Avoid fetch()+Cache Storage for cross-origin hosts — failed/rate-limited
 * responses were poisoning loads so grid thumbs broke while full URLs worked.
 */
export function prefetchImage(url: string): Promise<void> {
  if (!url || warmed.has(url)) return Promise.resolve()
  if (typeof Image === 'undefined') return Promise.resolve()

  const existing = inflight.get(url)
  if (existing) return existing

  const task = new Promise<void>((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    img.referrerPolicy = 'no-referrer'
    img.onload = () => {
      warmed.add(url)
      inflight.delete(url)
      resolve()
    }
    img.onerror = () => {
      inflight.delete(url)
      resolve()
    }
    img.src = url
  })

  inflight.set(url, task)
  return task
}

/** Prefetch the first N image URLs (default: top 10). */
export function prefetchTopImages(
  urls: readonly string[],
  limit = EAGER_IMAGE_COUNT,
): void {
  for (const url of urls.slice(0, limit)) {
    void prefetchImage(url)
  }
}

export function isImageWarmed(url: string): boolean {
  return warmed.has(url)
}
