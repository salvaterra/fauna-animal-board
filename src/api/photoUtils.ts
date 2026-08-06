import { cleanMediaUrl } from '../lib/mediaUrl'
import type { AnimalPhoto, PhotoResult } from '../types'

/**
 * Stable identity keys for an image across size/CDN variants
 * (iNat medium vs large, Wikimedia original vs 500px thumb, etc.).
 */
export function animalPhotoIdentityKeys(
  photo: Pick<AnimalPhoto, 'id' | 'url' | 'mediumUrl'>,
): string[] {
  const keys = new Set<string>()
  const haystack = `${photo.url} ${photo.mediumUrl}`

  if (
    (typeof photo.id === 'number' || /^\d+$/.test(String(photo.id))) &&
    (typeof photo.id === 'number' ||
      /inaturalist|amazonaws\.com|cloudfront/i.test(haystack))
  ) {
    keys.add(`inat:${photo.id}`)
  }

  for (const raw of [photo.url, photo.mediumUrl]) {
    for (const key of urlIdentityKeys(raw)) keys.add(key)
  }

  return [...keys]
}

export function photoIdentityKeys(photo: PhotoResult): string[] {
  const keys = new Set(animalPhotoIdentityKeys(photo.photo))

  if (photo.id.startsWith('inat-photo-')) {
    const numeric = photo.id.slice('inat-photo-'.length)
    if (/^\d+$/.test(numeric)) keys.add(`inat:${numeric}`)
  }

  if (keys.size === 0) keys.add(`id:${photo.id}`)
  return [...keys]
}

function urlIdentityKeys(url: string | null | undefined): string[] {
  const cleaned = cleanMediaUrl(url)
  if (!cleaned) return []

  try {
    const parsed = new URL(cleaned)
    const host = parsed.hostname
    const path = parsed.pathname
    const keys: string[] = []

    // iNaturalist / open-data CDN: /photos/12345/medium.jpg
    const inat = path.match(/\/photos\/(\d+)(?:\/|\.|$)/i)
    if (
      inat &&
      (host.includes('inaturalist') ||
        host.includes('amazonaws.com') ||
        host.includes('cloudfront'))
    ) {
      keys.push(`inat:${inat[1]}`)
    }

    // Wikimedia uploads — collapse all thumb sizes to the filename.
    if (host === 'upload.wikimedia.org') {
      const file = wikimediaFileName(path)
      if (file) keys.push(`wm:${file}`)
    }

    // commons Special:FilePath/File.jpg
    const special = path.match(/\/Special:FilePath\/(.+)$/i)
    if (special?.[1]) {
      keys.push(`wm:${decodeURIComponent(special[1]).toLowerCase()}`)
    }

    keys.push(`url:${parsed.origin}${path}`)
    return keys
  } catch {
    return [`url:${cleaned.split('?')[0]}`]
  }
}

function wikimediaFileName(path: string): string | null {
  // Thumb: /wikipedia/commons/thumb/a/ab/File.jpg/500px-File.jpg
  const thumb = path.match(
    /\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/([^/]+)\/\d+px-[^/]+$/i,
  )
  if (thumb?.[1]) return decodeURIComponent(thumb[1]).toLowerCase()

  const looseThumb = path.match(/\/thumb\/.+\/([^/]+)\/\d+px-[^/]+$/i)
  if (looseThumb?.[1]) return decodeURIComponent(looseThumb[1]).toLowerCase()

  // Original: /wikipedia/commons/a/ab/File.jpg
  const original = path.match(
    /\/(?:commons|en)\/[0-9a-f]\/[0-9a-f]{2}\/([^/]+)$/i,
  )
  if (original?.[1]) return decodeURIComponent(original[1]).toLowerCase()

  const leaf = decodeURIComponent(path.split('/').pop() || '').replace(
    /^\d+px-/,
    '',
  )
  return leaf ? leaf.toLowerCase() : null
}

/** Keep the first photo for each unique image identity. */
export function dedupePhotosByUrl(photos: PhotoResult[]): PhotoResult[] {
  const merged: PhotoResult[] = []
  const seen = new Set<string>()

  for (const photo of photos) {
    const keys = photoIdentityKeys(photo)
    if (keys.some((key) => seen.has(key))) continue
    for (const key of keys) seen.add(key)
    merged.push(photo)
  }

  return merged
}
