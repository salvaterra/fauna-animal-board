/** How many images to prefetch + load eagerly (above the fold). */
export const EAGER_IMAGE_COUNT = 10

const CACHE_NAME = 'fauna-images-v1'
const warmed = new Set<string>()
const inflight = new Map<string, Promise<void>>()

function canUseCacheStorage(): boolean {
  return typeof caches !== 'undefined'
}

/** Warm the browser (and Cache Storage when CORS allows) for a single URL. */
export function prefetchImage(url: string): Promise<void> {
  if (!url || warmed.has(url)) return Promise.resolve()

  const existing = inflight.get(url)
  if (existing) return existing

  const task = (async () => {
    try {
      if (canUseCacheStorage()) {
        const cache = await caches.open(CACHE_NAME)
        const hit = await cache.match(url)
        if (hit) {
          warmed.add(url)
          return
        }
        try {
          const response = await fetch(url, {
            mode: 'cors',
            credentials: 'omit',
            cache: 'force-cache',
          })
          if (response.ok) {
            await cache.put(url, response.clone())
            warmed.add(url)
            return
          }
        } catch {
          // Cross-origin hosts may block Cache Storage; fall back to Image().
        }
      }

      await new Promise<void>((resolve, reject) => {
        const img = new Image()
        img.decoding = 'async'
        img.onload = () => resolve()
        img.onerror = () => reject(new Error(`Failed to prefetch ${url}`))
        img.src = url
      })
      warmed.add(url)
    } catch {
      // Prefetch is best-effort; lazy <img> will still load on demand.
    } finally {
      inflight.delete(url)
    }
  })()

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
