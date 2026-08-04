import { useEffect, useId, useRef } from 'react'
import {
  CATEGORIES,
  type AnimalCategory,
} from '../data/curatedAnimals'
import { MessageBar } from './MessageBar'

type SearchPanelProps = {
  open: boolean
  value: string
  loading: boolean
  message: string
  speaking: boolean
  voiceEnabled: boolean
  category: AnimalCategory
  onToggle: () => void
  onChange: (value: string) => void
  onSubmit: () => void
  onSpeak: () => void
  onClear: () => void
  onToggleVoice: () => void
  onCategoryChange: (category: AnimalCategory) => void
}

/**
 * Search tools as an open/close panel (not a dropdown).
 * Closed: one open button. Open: full sheet with a large close control.
 */
export function SearchPanel({
  open,
  value,
  loading,
  message,
  speaking,
  voiceEnabled,
  category,
  onToggle,
  onChange,
  onSubmit,
  onSpeak,
  onClear,
  onToggleVoice,
  onCategoryChange,
}: SearchPanelProps) {
  const panelId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const activeCategory = CATEGORIES.find((item) => item.id === category)
  const openLabel = message
    ? `Search tools · ${message}`
    : activeCategory && activeCategory.id !== 'all'
      ? `Search tools · ${activeCategory.label}`
      : 'Search tools'

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onToggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onToggle])

  return (
    <div className={`search-panel${open ? ' is-open' : ''}`}>
      {!open ? (
        <button
          type="button"
          className="search-panel__open"
          aria-expanded={false}
          aria-controls={panelId}
          onClick={onToggle}
        >
          {openLabel}
        </button>
      ) : null}

      {open ? (
        <div
          id={panelId}
          className="search-panel__sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Search tools"
        >
          <button
            ref={closeRef}
            type="button"
            className="search-panel__close"
            aria-expanded={true}
            onClick={onToggle}
          >
            <span className="search-panel__close-x" aria-hidden="true">
              ×
            </span>
            Close
          </button>

          <div className="search-panel__body">
            <MessageBar
              text={message}
              speaking={speaking}
              voiceEnabled={voiceEnabled}
              onSpeak={onSpeak}
              onClear={onClear}
              onToggleVoice={onToggleVoice}
            />

            <div
              className="aac-folders search-panel__chips"
              role="tablist"
              aria-label="Animal groups"
            >
              {CATEGORIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={category === item.id}
                  className={`aac-folder${category === item.id ? ' is-active' : ''}`}
                  onClick={() => onCategoryChange(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <form
              className="search"
              onSubmit={(event) => {
                event.preventDefault()
                onSubmit()
              }}
            >
              <input
                className="search__field"
                type="search"
                name="q"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder="Type an animal name…"
                aria-label="Search animals"
                autoComplete="off"
              />
              <button
                className="search__submit"
                type="submit"
                disabled={loading || !value.trim()}
              >
                {loading ? 'Searching…' : 'Search'}
              </button>
            </form>

            <p className="search-panel__hint">
              Picture cards work anytime. Use this panel to filter groups, read
              the message, or type a name.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
