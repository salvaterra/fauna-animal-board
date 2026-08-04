type SearchBarProps = {
  value: string
  loading: boolean
  onChange: (value: string) => void
  onSubmit: () => void
}

export function SearchBar({ value, loading, onChange, onSubmit }: SearchBarProps) {
  return (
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
        placeholder="Search animals — pomeranian, red fox, lion running…"
        aria-label="Search animals"
        autoComplete="off"
        autoFocus
      />
      <button className="search__submit" type="submit" disabled={loading || !value.trim()}>
        {loading ? 'Searching…' : 'Search'}
      </button>
    </form>
  )
}
