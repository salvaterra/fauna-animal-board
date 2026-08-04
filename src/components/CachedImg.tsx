import { useEffect, useState } from 'react'
import { EAGER_IMAGE_COUNT, isImageWarmed } from '../lib/imageCache'

type CachedImgProps = {
  src: string
  /** Used when `src` fails (e.g. broken Commons thumb → full file). */
  fallbackSrc?: string | null
  alt: string
  /** Zero-based index in the visible list; first 10 load eagerly. */
  index?: number
  className?: string
  eagerCount?: number
}

/**
 * Loads the first `eagerCount` images immediately,
 * then lazy-loads the rest as they approach the viewport.
 * Falls back to `fallbackSrc` when the primary URL errors.
 */
export function CachedImg({
  src,
  fallbackSrc,
  alt,
  index = EAGER_IMAGE_COUNT,
  className,
  eagerCount = EAGER_IMAGE_COUNT,
}: CachedImgProps) {
  const [displaySrc, setDisplaySrc] = useState(src)

  useEffect(() => {
    setDisplaySrc(src)
  }, [src])

  const eager =
    index < eagerCount || isImageWarmed(src) || isImageWarmed(displaySrc)

  return (
    <img
      src={displaySrc}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={index < 3 ? 'high' : eager ? 'auto' : 'low'}
      referrerPolicy="no-referrer"
      onError={() => {
        if (fallbackSrc && displaySrc !== fallbackSrc) {
          setDisplaySrc(fallbackSrc)
          return
        }
        if (displaySrc.includes('?')) {
          setDisplaySrc(displaySrc.split('?')[0]!)
        }
      }}
    />
  )
}
