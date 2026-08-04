import type {
  Animal,
  AnimalDetail,
  AnimalPhoto,
  PhotoDetail,
  PhotoResult,
  SearchResult,
  SpeciesResult,
} from '../types'

const INAT = 'https://api.inaturalist.org/v1'
const OPENVERSE = 'https://api.openverse.org/v1'
const ANIMALIA = 1

type INatPhoto = {
  id?: number
  attribution?: string
  url?: string
  medium_url?: string
  square_url?: string
  large_url?: string
  original_url?: string
}

type INatTaxon = {
  id: number
  name: string
  preferred_common_name?: string
  english_common_name?: string
  rank: string
  wikipedia_url?: string
  observations_count?: number
  default_photo?: INatPhoto | null
  taxon_photos?: Array<{ photo: INatPhoto }>
  iconic_taxon_name?: string
}

type INatObservation = {
  id: number
  photos?: INatPhoto[]
}

type OpenverseImage = {
  id: string
  title?: string
  url?: string
  thumbnail?: string
  creator?: string | null
  foreign_landing_url?: string
  license?: string
  license_version?: string
  attribution?: string
  description?: string | null
  tags?: Array<string | { name?: string }>
}

type WikiPage = {
  pageid: number
  title: string
  imageinfo?: Array<{
    url?: string
    thumburl?: string
    extmetadata?: Record<string, { value?: string }>
  }>
}

const ACTION_WORDS = new Set([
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

function toPhoto(photo: INatPhoto, fallbackId: number | string = 0): AnimalPhoto | null {
  const medium =
    photo.medium_url ||
    photo.url?.replace('square', 'medium') ||
    photo.square_url ||
    photo.url
  const large =
    photo.large_url ||
    photo.original_url ||
    photo.url?.replace('square', 'large') ||
    medium

  if (!medium && !large) return null

  return {
    id: photo.id ?? fallbackId,
    url: large || medium!,
    mediumUrl: medium || large!,
    attribution: photo.attribution || 'iNaturalist',
  }
}

function taxonName(taxon: INatTaxon): string {
  return taxon.preferred_common_name || taxon.english_common_name || taxon.name
}

function toSpecies(taxon: INatTaxon): SpeciesResult | null {
  const photo = taxon.default_photo
    ? toPhoto(taxon.default_photo, taxon.id)
    : null
  if (!photo) return null

  return {
    kind: 'species',
    id: taxon.id,
    name: taxonName(taxon),
    scientificName: taxon.name,
    rank: taxon.rank,
    photo,
    wikipediaUrl: taxon.wikipedia_url ?? null,
    observationsCount: taxon.observations_count ?? 0,
  }
}

function toAnimal(taxon: INatTaxon): Animal {
  return {
    id: taxon.id,
    name: taxonName(taxon),
    scientificName: taxon.name,
    rank: taxon.rank,
    photo: taxon.default_photo ? toPhoto(taxon.default_photo, taxon.id) : null,
    wikipediaUrl: taxon.wikipedia_url ?? null,
    observationsCount: taxon.observations_count ?? 0,
  }
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokens(text: string): string[] {
  return normalize(text).split(' ').filter(Boolean)
}

function scoreSpeciesMatch(query: string, taxon: INatTaxon): number {
  const q = normalize(query)
  const common = normalize(taxonName(taxon))
  const scientific = normalize(taxon.name)
  const qTokens = tokens(query).filter((t) => !ACTION_WORDS.has(t))
  const commonTokens = tokens(common)

  if (common === q || scientific === q) return 100
  if (qTokens.length > 0 && common === qTokens.join(' ')) return 98
  if (common.startsWith(q) || scientific.startsWith(q)) return 90
  if (qTokens.length > 0 && common.startsWith(qTokens.join(' '))) return 88

  // Exact token equality for animal part: "lion" ↔ "Lion"
  if (qTokens.length === 1 && commonTokens.length === 1 && commonTokens[0] === qTokens[0]) {
    return 95
  }

  // Prefer whole-word containment over substring ("lion" in "lionfish" scores lower)
  const wholeWord = new RegExp(`(?:^|\\s)${qTokens.join('\\s+')}(?:\\s|$)`)
  if (qTokens.length > 0 && wholeWord.test(common)) return 82

  const commonSet = new Set(commonTokens)
  const overlap = qTokens.filter((t) => commonSet.has(t)).length
  if (overlap === qTokens.length && qTokens.length > 0) {
    // Penalize extra words in the common name ("Lion's Mane" vs "lion")
    const extra = Math.max(0, commonTokens.length - qTokens.length)
    return Math.max(55, 78 - extra * 12)
  }
  if (overlap > 0) return 35 + overlap * 8

  if (scientific.includes(q)) return 45
  return 0
}

function looksLikePhraseQuery(query: string): boolean {
  const parts = tokens(query)
  if (parts.length < 2) return false
  return parts.some((part) => ACTION_WORDS.has(part))
}

function animalCandidates(query: string): string[] {
  const parts = tokens(query)
  const candidates: string[] = []
  const seen = new Set<string>()

  const push = (value: string) => {
    const next = normalize(value)
    if (!next || seen.has(next)) return
    seen.add(next)
    candidates.push(next)
  }

  push(query)

  const withoutActions = parts.filter((part) => !ACTION_WORDS.has(part))
  if (withoutActions.length > 0 && withoutActions.length < parts.length) {
    push(withoutActions.join(' '))
  }

  for (let end = parts.length - 1; end >= 1; end -= 1) {
    push(parts.slice(0, end).join(' '))
  }

  return candidates
}

async function fetchTaxaAutocomplete(query: string): Promise<INatTaxon[]> {
  const params = new URLSearchParams({
    q: query,
    per_page: '20',
  })
  const res = await fetch(`${INAT}/taxa/autocomplete?${params}`)
  if (!res.ok) return []
  const data = (await res.json()) as { results: INatTaxon[] }
  return data.results ?? []
}

async function fetchTaxaSearch(query: string): Promise<INatTaxon[]> {
  const params = new URLSearchParams({
    q: query,
    is_active: 'true',
    taxon_id: String(ANIMALIA),
    per_page: '20',
    order: 'desc',
    order_by: 'observations_count',
  })
  const res = await fetch(`${INAT}/taxa?${params}`)
  if (!res.ok) return []
  const data = (await res.json()) as { results: INatTaxon[] }
  return data.results ?? []
}

async function searchSpecies(query: string): Promise<SpeciesResult[]> {
  const candidates = animalCandidates(query)
  const batches = await Promise.all(
    candidates.slice(0, 3).map(async (candidate) => {
      const [auto, search] = await Promise.all([
        fetchTaxaAutocomplete(candidate),
        fetchTaxaSearch(candidate),
      ])
      return [...auto, ...search]
    }),
  )

  const byId = new Map<number, { taxon: INatTaxon; score: number }>()
  for (const taxon of batches.flat()) {
    const score = Math.max(
      scoreSpeciesMatch(query, taxon),
      ...candidates.map((c) => scoreSpeciesMatch(c, taxon) - (c === normalize(query) ? 0 : 4)),
    )
    if (score < 55) continue
    const existing = byId.get(taxon.id)
    if (!existing || score > existing.score) {
      byId.set(taxon.id, { taxon, score })
    }
  }

  return [...byId.values()]
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.taxon.observations_count ?? 0) - (a.taxon.observations_count ?? 0),
    )
    .map(({ taxon }) => toSpecies(taxon))
    .filter((item): item is SpeciesResult => item !== null)
    .slice(0, 16)
}

function openverseTags(image: OpenverseImage): string {
  if (!image.tags) return ''
  return image.tags
    .map((tag) => (typeof tag === 'string' ? tag : tag.name || ''))
    .join(' ')
}

function scorePhotoMatch(query: string, title: string, extra = ''): number {
  const qTokens = tokens(query)
  if (qTokens.length === 0) return 0

  const haystack = normalize(`${title} ${extra}`)
  const animalTokens = qTokens.filter((t) => !ACTION_WORDS.has(t))
  const actionTokens = qTokens.filter((t) => ACTION_WORDS.has(t) && t.length > 2)

  let score = 0
  let matchedAnimal = 0
  let matchedAction = 0

  for (const token of animalTokens) {
    const whole = new RegExp(`(?:^|\\s)${token}(?:\\s|$)`)
    if (whole.test(haystack)) {
      matchedAnimal += 1
      score += 28
    } else if (haystack.includes(token)) {
      matchedAnimal += 0.4
      score += 8
    }
  }

  for (const token of actionTokens) {
    if (haystack.includes(token)) {
      matchedAction += 1
      score += 24
    }
  }

  // Require the animal subject for phrase queries.
  if (animalTokens.length > 0 && matchedAnimal < 1) return 0
  if (actionTokens.length > 0 && matchedAction === 0) score -= 15

  if (normalize(title) === normalize(query)) score += 40
  if (haystack.includes(normalize(query))) score += 30

  return score
}

function toPhotoResult(image: OpenverseImage): PhotoResult | null {
  const url = image.url || image.thumbnail
  if (!url) return null

  const attribution =
    image.attribution ||
    [image.creator, image.license ? `CC ${image.license}` : null]
      .filter(Boolean)
      .join(' · ') ||
    'Openverse'

  return {
    kind: 'photo',
    id: image.id,
    name: image.title?.trim() || 'Untitled photograph',
    scientificName: image.creator ? `by ${image.creator}` : 'Openverse',
    photo: {
      id: image.id,
      url,
      mediumUrl: image.thumbnail || url,
      attribution,
    },
    sourceUrl: image.foreign_landing_url || url,
    license: image.license
      ? `CC ${image.license}${image.license_version ? ` ${image.license_version}` : ''}`
      : 'Unknown license',
    creator: image.creator ?? null,
  }
}

async function searchOpenverse(query: string): Promise<Array<{ result: PhotoResult; score: number }>> {
  // Anonymous Openverse requests cap page_size at 20.
  const params = new URLSearchParams({
    q: query,
    page_size: '20',
    category: 'photograph',
  })

  const res = await fetch(`${OPENVERSE}/images/?${params}`)
  if (!res.ok) return []

  const data = (await res.json()) as { results?: OpenverseImage[] }
  const scored: Array<{ result: PhotoResult; score: number }> = []

  for (const image of data.results ?? []) {
    const result = toPhotoResult(image)
    if (!result) continue
    const score = scorePhotoMatch(
      query,
      image.title || '',
      `${image.description || ''} ${openverseTags(image)}`,
    )
    if (score < 20) continue
    scored.push({ result, score })
  }

  return scored
}

async function searchWikimedia(query: string): Promise<Array<{ result: PhotoResult; score: number }>> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrnamespace: '6',
    gsrlimit: '16',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '800',
    format: 'json',
    origin: '*',
  })

  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`)
  if (!res.ok) return []

  const data = (await res.json()) as { query?: { pages?: Record<string, WikiPage> } }
  const pages = Object.values(data.query?.pages ?? {})
  const scored: Array<{ result: PhotoResult; score: number }> = []

  for (const page of pages) {
    const info = page.imageinfo?.[0]
    const url = info?.thumburl || info?.url
    if (!url) continue
    if (!/\.(jpe?g|png|webp)/i.test(page.title) && !/\.(jpe?g|png|webp)/i.test(url)) {
      continue
    }

    const artist = info?.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, '') || 'Wikimedia Commons'
    const license =
      info?.extmetadata?.LicenseShortName?.value ||
      info?.extmetadata?.License?.value ||
      'Wikimedia'
    const title = page.title.replace(/^File:/, '').replace(/\.[^.]+$/, '')
    const score = scorePhotoMatch(query, title, artist)

    if (score < 20) continue

    const id = `wiki-${page.pageid}`
    scored.push({
      score,
      result: {
        kind: 'photo',
        id,
        name: title,
        scientificName: `by ${artist}`,
        photo: {
          id,
          url: info?.url || url,
          mediumUrl: url,
          attribution: artist,
        },
        sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
        license,
        creator: artist,
      },
    })
  }

  return scored
}

async function searchPhotos(query: string): Promise<PhotoResult[]> {
  const [openverse, wikimedia] = await Promise.all([
    searchOpenverse(query).catch(() => []),
    searchWikimedia(query).catch(() => []),
  ])

  const merged = [...openverse, ...wikimedia].sort((a, b) => b.score - a.score)
  const seen = new Set<string>()
  const results: PhotoResult[] = []

  for (const item of merged) {
    const key = item.result.photo.url.split('?')[0]
    if (seen.has(key)) continue
    seen.add(key)
    results.push(item.result)
    if (results.length >= 24) break
  }

  return results
}

export async function searchAnimals(query: string): Promise<SearchResult[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const phrase = looksLikePhraseQuery(trimmed)
  const [speciesSettled, photosSettled] = await Promise.allSettled([
    searchSpecies(trimmed),
    searchPhotos(trimmed),
  ])

  const species =
    speciesSettled.status === 'fulfilled' ? speciesSettled.value : []
  const photos =
    photosSettled.status === 'fulfilled' ? photosSettled.value : []

  if (
    speciesSettled.status === 'rejected' &&
    photosSettled.status === 'rejected'
  ) {
    throw new Error('Unable to search animals right now.')
  }

  // Phrase queries like "lion running" lead with matching photographs.
  if (phrase) {
    const topSpecies = species
      .filter((item) => {
        const animalPart = tokens(trimmed)
          .filter((t) => !ACTION_WORDS.has(t))
          .join(' ')
        const name = normalize(item.name)
        return (
          name === animalPart ||
          name === normalize(trimmed) ||
          (animalPart.length > 0 && name.startsWith(animalPart) && tokens(item.name).length <= tokens(animalPart).length + 1)
        )
      })
      .slice(0, 2)
    if (photos.length === 0 && topSpecies.length === 0) return species.slice(0, 8)
    return [...photos, ...topSpecies]
  }

  // Species-first for names like "red fox"; still include related photos.
  if (species.length > 0) {
    return [...species, ...photos.slice(0, 12)]
  }

  return photos
}

export async function getAnimalDetail(id: number): Promise<AnimalDetail> {
  const [taxonRes, obsRes] = await Promise.all([
    fetch(`${INAT}/taxa/${id}`),
    fetch(
      `${INAT}/observations?taxon_id=${id}&photos=true&quality_grade=research&per_page=12&order_by=votes`,
    ),
  ])

  if (!taxonRes.ok) throw new Error('Unable to load this animal.')

  const taxonData = (await taxonRes.json()) as { results: INatTaxon[] }
  const taxon = taxonData.results[0]
  if (!taxon) throw new Error('Animal not found.')

  const animal = toAnimal(taxon)
  const photos: AnimalPhoto[] = []
  const seen = new Set<string>()

  const pushPhoto = (photo: AnimalPhoto | null) => {
    if (!photo || seen.has(photo.url)) return
    seen.add(photo.url)
    photos.push(photo)
  }

  pushPhoto(animal.photo)

  for (const entry of taxon.taxon_photos ?? []) {
    pushPhoto(toPhoto(entry.photo, entry.photo.id ?? photos.length))
  }

  if (obsRes.ok) {
    const obsData = (await obsRes.json()) as { results: INatObservation[] }
    for (const obs of obsData.results) {
      for (const photo of obs.photos ?? []) {
        pushPhoto(toPhoto(photo, photo.id ?? obs.id))
      }
    }
  }

  let wikipediaSummary: string | null = null
  if (taxon.wikipedia_url) {
    const title = decodeURIComponent(
      taxon.wikipedia_url.split('/wiki/')[1] || '',
    )
    if (title) {
      try {
        const wikiRes = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
        )
        if (wikiRes.ok) {
          const wiki = (await wikiRes.json()) as { extract?: string }
          wikipediaSummary = wiki.extract ?? null
        }
      } catch {
        wikipediaSummary = null
      }
    }
  }

  return {
    ...animal,
    photos,
    wikipediaSummary,
  }
}

export async function getPhotoDetail(id: string): Promise<PhotoDetail> {
  if (id.startsWith('wiki-')) {
    throw new Error('Use search card data for Wikimedia results.')
  }

  const res = await fetch(`${OPENVERSE}/images/${id}/`)
  if (!res.ok) throw new Error('Unable to load this photograph.')

  const image = (await res.json()) as OpenverseImage
  const result = toPhotoResult(image)
  if (!result) throw new Error('Photograph not found.')

  return {
    ...result,
    description: image.description ?? null,
  }
}

export const SUGGESTED_ANIMALS = [
  'lion running',
  'eagle flying',
  'red fox',
  'humpback whale',
  'snow leopard',
  'kingfisher',
] as const
