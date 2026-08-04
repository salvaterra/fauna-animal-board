export type SpeakOptions = {
  rate?: number
  pitch?: number
  lang?: string
}

let voicesReady: Promise<void> | null = null

function ensureVoices(): Promise<void> {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    return Promise.resolve()
  }

  if (!voicesReady) {
    voicesReady = new Promise((resolve) => {
      const existing = window.speechSynthesis.getVoices()
      if (existing.length > 0) {
        resolve()
        return
      }
      const onVoices = () => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoices)
        resolve()
      }
      window.speechSynthesis.addEventListener('voiceschanged', onVoices)
      // Safari sometimes never fires voiceschanged.
      window.setTimeout(resolve, 500)
    })
  }

  return voicesReady
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null

  const preferred = voices.find(
    (voice) =>
      voice.lang.toLowerCase().startsWith(lang.toLowerCase()) &&
      /google|samantha|daniel|karen|moira|premium|enhanced/i.test(voice.name),
  )
  if (preferred) return preferred

  return (
    voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(lang.toLowerCase()),
    ) ||
    voices.find((voice) => voice.lang.toLowerCase().startsWith('en')) ||
    voices[0] ||
    null
  )
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function stopSpeaking(): void {
  if (!canSpeak()) return
  window.speechSynthesis.cancel()
}

export async function speak(
  text: string,
  options: SpeakOptions = {},
): Promise<void> {
  const trimmed = text.trim()
  if (!trimmed || !canSpeak()) return

  await ensureVoices()
  stopSpeaking()

  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(trimmed)
    utterance.lang = options.lang || 'en-US'
    utterance.rate = options.rate ?? 0.9
    utterance.pitch = options.pitch ?? 1

    const voice = pickVoice(utterance.lang)
    if (voice) utterance.voice = voice

    utterance.onend = () => resolve()
    utterance.onerror = () => resolve()
    window.speechSynthesis.speak(utterance)
  })
}

/** Build a short spoken summary for a completed search. */
export function buildSearchAnnouncement(input: {
  query: string
  mode: 'species' | 'scene'
  animalName?: string | null
  scientificName?: string | null
  description?: string | null
  photoCount?: number
}): string {
  const { query, animalName, photoCount = 0 } = input

  if (!animalName) {
    return `No animal found for ${query}.`
  }

  if (photoCount > 0) {
    return `Here are pictures of ${animalName}.`
  }

  return `Found ${animalName}.`
}
