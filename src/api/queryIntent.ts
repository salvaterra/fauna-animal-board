/**
 * Scene/action words. Presence ⇒ scene mode ("lion running").
 * Also stripped to recover the animal subject.
 */
export const ACTION_WORDS = new Set([
  'running',
  'run',
  'flying',
  'fly',
  'swimming',
  'swim',
  'hunting',
  'hunt',
  'sleeping',
  'sleep',
  'eating',
  'eat',
  'jumping',
  'jump',
  'walking',
  'walk',
  'climbing',
  'climb',
  'playing',
  'play',
  'roaring',
  'howling',
  'diving',
  'dive',
  'resting',
  'rest',
  'fighting',
  'fight',
  'drinking',
  'drink',
  'grooming',
  'groom',
  'sitting',
  'standing',
  'lying',
  'posing',
  'close',
  'up',
  'baby',
  'young',
  'wild',
  'in',
  'on',
  'at',
  'the',
  'a',
  'an',
  'of',
  'with',
])

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function tokens(text: string): string[] {
  return normalize(text).split(' ').filter(Boolean)
}

/** Light English plural fold so "camel" matches "camels". */
export function stemToken(token: string): string {
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`
  if (token.length > 3 && /(xes|zes|ches|shes)$/.test(token)) {
    return token.replace(/(xes|zes|ches|shes)$/, (m) => m.slice(0, -2))
  }
  if (token.length > 2 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1)
  }
  return token
}

export function tokensEqual(a: string, b: string): boolean {
  return a === b || stemToken(a) === stemToken(b)
}

export function significantTokens(text: string): string[] {
  return tokens(text).filter((t) => !ACTION_WORDS.has(t) && t.length > 1)
}

export function isSceneQuery(query: string): boolean {
  const parts = tokens(query)
  return parts.length >= 2 && parts.some((part) => ACTION_WORDS.has(part))
}

export function speciesSubject(query: string): string {
  return significantTokens(query).join(' ') || normalize(query)
}
