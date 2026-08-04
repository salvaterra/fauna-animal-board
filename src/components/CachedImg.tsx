import { useEffect, useState } from 'react'
import { EAGER_IMAGE_COUNT, isImageWarmed } from '../lib/imageCache'
import { imageFallbackChain, toGridImageUrl } from '../lib/mediaUrl'

type CachedImgProps = {
  src: string
  /** Used when `src` fails (e.g. broken Commons thumb → another size). */
  fallbackSrc?: string | null
  alt: string
  /** Zero-based index in the visible list; first N load eagerly. */
  index?: number
  className?: string
  eagerCount?: number
}

/**
 * Loads the first `eagerCount` images immediately,
 * then lazy-loads the rest. Walks a fallback URL chain on error
 * (standard Wikimedia thumb sizes, Special:FilePath, etc.).
 */
export function CachedImg({
  src,
  fallbackSrc,
  alt,
  index = EAGER_IMAGE_COUNT,
  className,
  eagerCount = EAGER_IMAGE_COUNT,
}: CachedImgProps) {
  const chain = imageFallbackChain(toGridImageUrl(src) || src, fallbackSrc)
  const [chainIndex, setChainIndex] = useState(0)
  const displaySrc = chain[Math.min(chainIndex, chain.length - 1)] ?? src

  useEffect(() => {
    setChainIndex(0)
  }, [src, fallbackSrc])

  const eager =
    index < eagerCount ||
    isImageWarmed(src) ||
    isImageWarmed(displaySrc)

  return (
    <img
      key={displaySrc}
      src={displaySrc}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={index < 2 ? 'high' : eager ? 'auto' : 'low'}
      onError={() => {
        // Brief pause before the next candidate — helps with Commons 429 bursts.
        window.setTimeout(() => {
          setChainIndex((current) =>
            current + 1 < chain.length ? current + 1 : current,
          )
        }, 120 + index * 40)
      }}
    />
  )
}
