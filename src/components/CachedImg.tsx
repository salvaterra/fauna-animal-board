import { EAGER_IMAGE_COUNT, isImageWarmed } from '../lib/imageCache'

type CachedImgProps = {
  src: string
  alt: string
  /** Zero-based index in the visible list; first 10 load eagerly. */
  index?: number
  className?: string
  eagerCount?: number
}

/**
 * Loads the first `eagerCount` images immediately (and prefers cache),
 * then lazy-loads the rest as they approach the viewport.
 */
export function CachedImg({
  src,
  alt,
  index = EAGER_IMAGE_COUNT,
  className,
  eagerCount = EAGER_IMAGE_COUNT,
}: CachedImgProps) {
  const eager = index < eagerCount || isImageWarmed(src)

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={index < 3 ? 'high' : eager ? 'auto' : 'low'}
      referrerPolicy="no-referrer"
    />
  )
}
