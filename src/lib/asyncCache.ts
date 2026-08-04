import { normalize } from '../api/queryIntent'

const DEFAULT_MAX = 48

/**
 * Tiny LRU + in-flight dedupe for async lookups.
 * Keeps repeat animal searches instant (no network).
 */
export function createAsyncCache<T>(options?: { max?: number }) {
  const max = options?.max ?? DEFAULT_MAX
  const values = new Map<string, T>()
  const inflight = new Map<string, Promise<T>>()

  function peek(key: string): T | undefined {
    const hit = values.get(key)
    if (hit === undefined) return undefined
    // Refresh LRU order.
    values.delete(key)
    values.set(key, hit)
    return hit
  }

  function set(key: string, value: T) {
    if (values.has(key)) values.delete(key)
    values.set(key, value)
    while (values.size > max) {
      const oldest = values.keys().next().value
      if (oldest === undefined) break
      values.delete(oldest)
    }
  }

  async function getOrLoad(
    key: string,
    loader: () => Promise<T>,
  ): Promise<T> {
    const cached = peek(key)
    if (cached !== undefined) return cached

    const pending = inflight.get(key)
    if (pending) return pending

    const task = loader()
      .then((value) => {
        set(key, value)
        inflight.delete(key)
        return value
      })
      .catch((error) => {
        inflight.delete(key)
        throw error
      })

    inflight.set(key, task)
    return task
  }

  return { peek, set, getOrLoad }
}

export function searchCacheKey(query: string): string {
  return normalize(query.trim())
}
