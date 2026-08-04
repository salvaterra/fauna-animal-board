/** Strip tracking params and normalize protocol-relative URLs. */
export function cleanMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null
  let next = url.trim()
  if (!next) return null
  if (next.startsWith('//')) next = `https:${next}`
  try {
    const parsed = new URL(next)
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.startsWith('utm_')) parsed.searchParams.delete(key)
    }
    const query = parsed.searchParams.toString()
    return `${parsed.origin}${parsed.pathname}${query ? `?${query}` : ''}`
  } catch {
    return next
  }
}

const UPLOAD_HOST = 'upload.wikimedia.org'

/** Wikimedia production thumbnail steps (https://w.wiki/GHai). */
const WIKIMEDIA_THUMB_STEPS = [
  20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840,
] as const

function snapWikimediaThumbWidth(width: number): number {
  for (const step of WIKIMEDIA_THUMB_STEPS) {
    if (step >= width) return step
  }
  return WIKIMEDIA_THUMB_STEPS[WIKIMEDIA_THUMB_STEPS.length - 1]!
}

/**
 * Convert a Wikimedia Commons original/thumb URL to a resized thumb.
 * Must use standard step widths — other sizes return HTTP 400/429.
 */
export function toWikimediaSizedUrl(url: string, width = 500): string {
  const cleaned = cleanMediaUrl(url)
  if (!cleaned) return url
  const stepped = snapWikimediaThumbWidth(width)

  try {
    const parsed = new URL(cleaned)
    if (parsed.hostname !== UPLOAD_HOST) return cleaned

    const path = parsed.pathname
    // Already a thumb: /wikipedia/commons/thumb/a/ab/File.jpg/960px-File.jpg
    const thumbMatch = path.match(
      /^(.*?\/thumb\/.+\/)(\d+)px-([^/]+)$/i,
    )
    if (thumbMatch) {
      parsed.pathname = `${thumbMatch[1]}${stepped}px-${thumbMatch[3]}`
      return parsed.toString()
    }

    // Original: /wikipedia/commons/a/ab/File.jpg  (not already /thumb/)
    const originalMatch = path.match(
      /^(\/wikipedia\/(?:commons|en)\/)([0-9a-f])\/([0-9a-f]{2})\/([^/]+)$/i,
    )
    if (originalMatch) {
      const [, root, a, ab, file] = originalMatch
      parsed.pathname = `${root}thumb/${a}/${ab}/${file}/${stepped}px-${file}`
      return parsed.toString()
    }

    return cleaned
  } catch {
    return cleaned
  }
}

/** Prefer a mid-size URL for grids — avoids Commons 429s on huge originals. */
export function toGridImageUrl(url: string | null | undefined): string | null {
  const cleaned = cleanMediaUrl(url)
  if (!cleaned) return null
  if (cleaned.includes('upload.wikimedia.org')) {
    return toWikimediaSizedUrl(cleaned, 500)
  }
  return cleaned
}

/**
 * Build an ordered list of alternate URLs to try when an <img> fails.
 */
export function imageFallbackChain(
  primary: string,
  secondary?: string | null,
): string[] {
  const chain: string[] = []
  const push = (value: string | null | undefined) => {
    const next = cleanMediaUrl(value)
    if (!next || chain.includes(next)) return
    chain.push(next)
  }

  push(toGridImageUrl(primary))
  // Special:FilePath is more resilient under hotlink/rate-limit pressure.
  if (primary.includes('upload.wikimedia.org') || secondary?.includes('upload.wikimedia.org')) {
    try {
      const source = cleanMediaUrl(primary) || cleanMediaUrl(secondary) || primary
      const file = decodeURIComponent(
        new URL(source).pathname.split('/').pop() || '',
      ).replace(/^\d+px-/, '')
      if (file) {
        push(
          `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=500`,
        )
      }
    } catch {
      // ignore
    }
  }
  push(toWikimediaSizedUrl(primary, 330))
  push(toWikimediaSizedUrl(primary, 960))
  push(primary)
  push(toGridImageUrl(secondary))
  push(secondary)

  return chain
}
