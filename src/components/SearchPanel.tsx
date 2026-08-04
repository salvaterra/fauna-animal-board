import { useEffect, useRef } from 'react'

type SearchPanelProps = {
  open: boolean
  value: string
  loading: boolean
  onClose: () => void
  onChange: (value: string) => void
  onSubmit: () => void
}

/**
 * Search-only sheet. Opened from the header search icon.
 */
export function SearchPanel({
  open,
  value,
  loading,
  onClose,
  onChange,
  onSubmit,
}: SearchPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    // Focus the field so typing can start immediately (iPad keyboard).
    const id = window.setTimeout(() => inputRef.current?.focus(), 0)

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      id="animal-search-sheet"
      className="search-panel__sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Search animals"
    >
      <div className="search-panel__header">
        <h2 className="search-panel__title">Search</h2>
        <button
          type="button"
          className="search-panel__dismiss"
          aria-label="Close search"
          onClick={onClose}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      <form
        className="search"
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <input
          ref={inputRef}
          className="search__field"
          type="search"
          name="q"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Type an animal name…"
          aria-label="Animal name"
          autoComplete="off"
          enterKeyHint="search"
        />
        <button
          className="search__submit"
          type="submit"
          disabled={loading || !value.trim()}
        >
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>
    </div>
  )
}
