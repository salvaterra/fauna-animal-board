import { useEffect, useState } from 'react'
import { canSpeak, speak, stopSpeaking, warmVoices } from '../lib/tts'

const VOICE_KEY = 'fauna-voice-enabled'

function readVoicePreference(): boolean {
  if (typeof window === 'undefined') return true
  const stored = window.localStorage.getItem(VOICE_KEY)
  if (stored === null) return true
  return stored === '1'
}

export function useVoice() {
  const [voiceEnabled, setVoiceEnabled] = useState(readVoicePreference)
  const [voiceSupported] = useState(() => canSpeak())
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    warmVoices()
    const onFirstGesture = () => warmVoices()
    window.addEventListener('pointerdown', onFirstGesture, {
      once: true,
      passive: true,
    })
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture)
      stopSpeaking()
    }
  }, [])

  function setVoice(next: boolean) {
    setVoiceEnabled(next)
    window.localStorage.setItem(VOICE_KEY, next ? '1' : '0')
    if (!next) {
      stopSpeaking()
      setSpeaking(false)
    }
  }

  async function speakText(text: string) {
    if (!voiceSupported || !voiceEnabled || !text.trim()) return
    setSpeaking(true)
    try {
      await speak(text, { rate: 0.88, pitch: 1 })
    } finally {
      setSpeaking(false)
    }
  }

  function silence() {
    stopSpeaking()
    setSpeaking(false)
  }

  return {
    voiceEnabled,
    voiceSupported,
    speaking,
    setVoice,
    speakText,
    silence,
  }
}
