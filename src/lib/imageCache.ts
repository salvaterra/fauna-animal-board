/** How many images to prefetch + load eagerly (above the fold). */
export const EAGER_IMAGE_COUNT = 4

const warmed = new Set<string>()
const inflight = new Map<string, Promise<void>>()

/**
 * Warm the browser HTTP cache via Image() only.
 * Keep concurrency low — Wikimedia rate-limits bursts of large originals.
 */
export function prefetchImage(url: string): Promise<void> {
  if (!url || warmed.has(url)) return Promise.resolve()
  if (typeof Image === 'undefined') return Promise.resolve()

  const existing = inflight.get(url)
  if (existing) return existing

  const task = new Promise<void>((resolve) => {
    const img = new Image()
    img.decoding = 'async'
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

/** Prefetch the first N image URLs sequentially in small batches. */
export function prefetchTopImages(
  urls: readonly string[],
  limit = EAGER_IMAGE_COUNT,
): void {
  const list = urls.filter(Boolean).slice(0, limit)
  void (async () => {
    for (const url of list) {
      await prefetchImage(url)
    }
  })()
}

export function isImageWarmed(url: string): boolean {
  return warmed.has(url)
}
