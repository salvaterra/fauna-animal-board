import { useEffect, useMemo, useState } from 'react'
import type { AnimalDetail as AnimalDetailType, PhotoDetail } from '../types'
import { usePrefetchImages } from '../hooks/usePrefetchImages'
import { CachedImg } from './CachedImg'

type AnimalDetailProps = {
  detail: AnimalDetailType | null
  photoDetail: PhotoDetail | null
  loading: boolean
  error: string | null
  onClose: () => void
}

export function AnimalDetailModal({
  detail,
  photoDetail,
  loading,
  error,
  onClose,
}: AnimalDetailProps) {
  const [activePhoto, setActivePhoto] = useState(0)
  const isPhoto = photoDetail != null && detail == null

  useEffect(() => {
    setActivePhoto(0)
  }, [detail?.id, photoDetail?.id])

  const photoUrls = useMemo(
    () => detail?.photos.map((item) => item.mediumUrl) ?? [],
    [detail?.photos],
  )
  usePrefetchImages(photoUrls)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  const photo = isPhoto
    ? photoDetail.photo
    : detail?.photos[activePhoto]

  const title = isPhoto ? photoDetail.name : detail?.name
  const subtitle = isPhoto
    ? photoDetail.scientificName
    : detail?.scientificName

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="animal-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal__top">
          {photo ? (
            <CachedImg
              src={photo.url}
              fallbackSrc={
                photo.mediumUrl !== photo.url ? photo.mediumUrl : null
              }
              alt={title ?? 'Animal'}
              index={0}
            />
          ) : (
            <div className="skeleton" style={{ height: '100%', aspectRatio: 'auto' }} />
          )}
          <button
            type="button"
            className="modal__close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="modal__body">
          {loading && <p className="status">Loading photographs…</p>}
          {error && <p className="status status--error">{error}</p>}

          {!loading && (detail || photoDetail) && (
            <>
              <h2 id="animal-detail-title">{title}</h2>
              {subtitle && <p className="modal__scientific">{subtitle}</p>}

              {detail?.wikipediaSummary && (
                <p className="modal__summary">{detail.wikipediaSummary}</p>
              )}
              {!detail?.wikipediaSummary && detail?.description && (
                <p className="modal__summary">{detail.description}</p>
              )}
              {photoDetail?.description && (
                <p className="modal__summary">{photoDetail.description}</p>
              )}

              {detail && detail.photos.length > 1 && (
                <div className="thumbs" aria-label="More photographs">
                  {detail.photos.map((item, index) => (
                    <button
                      key={`${item.id}-${index}`}
                      type="button"
                      className={index === activePhoto ? 'is-active' : undefined}
                      onClick={() => setActivePhoto(index)}
                      aria-label={`Photo ${index + 1}`}
                    >
                      <CachedImg
                        src={item.url}
                        fallbackSrc={
                          item.mediumUrl !== item.url ? item.mediumUrl : null
                        }
                        alt=""
                        index={index}
                      />
                    </button>
                  ))}
                </div>
              )}

              <div className="modal__footer">
                <span>
                  {isPhoto
                    ? `${photoDetail.photo.attribution}${photoDetail.license ? ` · ${photoDetail.license}` : ''}`
                    : `${photo?.attribution}${
                        detail?.observationsCount
                          ? ` · ${detail.observationsCount.toLocaleString()} observations`
                          : ''
                      }`}
                </span>
                {isPhoto && photoDetail.sourceUrl && (
                  <a href={photoDetail.sourceUrl} target="_blank" rel="noreferrer">
                    View source
                  </a>
                )}
                {!isPhoto && detail?.wikipediaUrl && (
                  <a href={detail.wikipediaUrl} target="_blank" rel="noreferrer">
                    Read on Wikipedia
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
