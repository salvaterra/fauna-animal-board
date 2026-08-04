import { useId } from 'react'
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
 * Full search tools panel: message text, category chips, and typed search.
 * Collapsed by default so picture cards stay primary.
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
  const activeCategory = CATEGORIES.find((item) => item.id === category)
  const toggleLabel = open
    ? 'Hide search tools'
    : message
      ? `Search tools · ${message}`
      : activeCategory && activeCategory.id !== 'all'
        ? `Search tools · ${activeCategory.label}`
        : 'Search tools'

  return (
    <section className={`search-panel${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="search-panel__toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span>{toggleLabel}</span>
        <span className="search-panel__chevron" aria-hidden="true">
          {open ? '▴' : '▾'}
        </span>
      </button>

      {open ? (
        <div id={panelId} className="search-panel__body">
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
            Picture cards work anytime. Open this panel to filter groups, read
            the message, or type a name.
          </p>
        </div>
      ) : null}
    </section>
  )
}
