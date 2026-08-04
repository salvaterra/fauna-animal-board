import { useEffect, useState } from 'react'
import type { AnimalDetail as AnimalDetailType } from '../types'

type AnimalDetailProps = {
  detail: AnimalDetailType | null
  loading: boolean
  error: string | null
  onClose: () => void
}

export function AnimalDetailModal({
  detail,
  loading,
  error,
  onClose,
}: AnimalDetailProps) {
  const [activePhoto, setActivePhoto] = useState(0)

  useEffect(() => {
    setActivePhoto(0)
  }, [detail?.id])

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

  const photo = detail?.photos[activePhoto]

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
            <img src={photo.url} alt={detail?.name ?? 'Animal'} />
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

          {detail && !loading && (
            <>
              <h2 id="animal-detail-title">{detail.name}</h2>
              <p className="modal__scientific">{detail.scientificName}</p>
              {detail.wikipediaSummary && (
                <p className="modal__summary">{detail.wikipediaSummary}</p>
              )}

              {detail.photos.length > 1 && (
                <div className="thumbs" aria-label="More photographs">
                  {detail.photos.map((item, index) => (
                    <button
                      key={`${item.id}-${index}`}
                      type="button"
                      className={index === activePhoto ? 'is-active' : undefined}
                      onClick={() => setActivePhoto(index)}
                      aria-label={`Photo ${index + 1}`}
                    >
                      <img src={item.mediumUrl} alt="" />
                    </button>
                  ))}
                </div>
              )}

              <div className="modal__footer">
                <span>
                  {photo?.attribution}
                  {detail.observationsCount
                    ? ` · ${detail.observationsCount.toLocaleString()} observations`
                    : ''}
                </span>
                {detail.wikipediaUrl && (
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
