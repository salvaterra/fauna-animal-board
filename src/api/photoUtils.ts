import type { PhotoResult } from '../types'

/** Keep first photo for each unique image URL. */
export function dedupePhotosByUrl(photos: PhotoResult[]): PhotoResult[] {
  const merged: PhotoResult[] = []
  const seen = new Set<string>()
  for (const photo of photos) {
    const key = photo.photo.url.split('?')[0]
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(photo)
  }
  return merged
}
