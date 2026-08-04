type MessageBarProps = {
  text: string
  speaking: boolean
  voiceEnabled: boolean
  onSpeak: () => void
  onClear: () => void
  onToggleVoice: () => void
}

export function MessageBar({
  text,
  speaking,
  voiceEnabled,
  onSpeak,
  onClear,
  onToggleVoice,
}: MessageBarProps) {
  return (
    <section className="message-bar" aria-label="Message window">
      <div
        className={`message-bar__window${speaking ? ' is-speaking' : ''}`}
        aria-live="polite"
      >
        {text ? (
          <p className="message-bar__text">{text}</p>
        ) : (
          <p className="message-bar__placeholder">
            Tap a picture to choose an animal
          </p>
        )}
      </div>

      <div className="message-bar__actions">
        <button
          type="button"
          className="aac-action aac-action--speak"
          onClick={onSpeak}
          disabled={!text}
        >
          Speak
        </button>
        <button
          type="button"
          className="aac-action"
          onClick={onClear}
          disabled={!text}
        >
          Clear
        </button>
        <button
          type="button"
          className={`aac-action${voiceEnabled ? ' is-on' : ''}`}
          aria-pressed={voiceEnabled}
          onClick={onToggleVoice}
        >
          {voiceEnabled ? 'Voice on' : 'Voice off'}
        </button>
      </div>
    </section>
  )
}
