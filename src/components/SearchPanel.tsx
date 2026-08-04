import { useEffect, useId, useRef } from 'react'

type SearchPanelProps = {
  open: boolean
  value: string
  loading: boolean
  onToggle: () => void
  onChange: (value: string) => void
  onSubmit: () => void
}

export function SearchPanel({
  open,
  value,
  loading,
  onToggle,
  onChange,
  onSubmit,
}: SearchPanelProps) {
  const panelId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  return (
    <section className={`search-panel${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="search-panel__toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span>{open ? 'Hide typed search' : 'Type an animal name'}</span>
        <span className="search-panel__chevron" aria-hidden="true">
          {open ? '▴' : '▾'}
        </span>
      </button>

      <div
        id={panelId}
        className="search-panel__body"
        hidden={!open}
      >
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
          Or keep using the picture cards above — they work without typing.
        </p>
      </div>
    </section>
  )
}
