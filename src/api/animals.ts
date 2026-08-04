import type { Animal, AnimalDetail, AnimalPhoto } from '../types'

const API = 'https://api.inaturalist.org/v1'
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
}

type INatObservation = {
  id: number
  photos?: INatPhoto[]
  user?: { login?: string }
}

function toPhoto(photo: INatPhoto, fallbackId = 0): AnimalPhoto | null {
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

function toAnimal(taxon: INatTaxon): Animal {
  return {
    id: taxon.id,
    name:
      taxon.preferred_common_name ||
      taxon.english_common_name ||
      taxon.name,
    scientificName: taxon.name,
    rank: taxon.rank,
    photo: taxon.default_photo ? toPhoto(taxon.default_photo, taxon.id) : null,
    wikipediaUrl: taxon.wikipedia_url ?? null,
    observationsCount: taxon.observations_count ?? 0,
  }
}

export async function searchAnimals(query: string): Promise<Animal[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const params = new URLSearchParams({
    q: trimmed,
    is_active: 'true',
    taxon_id: String(ANIMALIA),
    per_page: '24',
    order: 'desc',
    order_by: 'observations_count',
  })

  const res = await fetch(`${API}/taxa?${params}`)
  if (!res.ok) throw new Error('Unable to search animals right now.')

  const data = (await res.json()) as { results: INatTaxon[] }
  return data.results
    .map(toAnimal)
    .filter((animal) => animal.photo !== null)
}

export async function getAnimalDetail(id: number): Promise<AnimalDetail> {
  const [taxonRes, obsRes] = await Promise.all([
    fetch(`${API}/taxa/${id}`),
    fetch(
      `${API}/observations?taxon_id=${id}&photos=true&quality_grade=research&per_page=12&order_by=votes`,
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

export const SUGGESTED_ANIMALS = [
  'red fox',
  'humpback whale',
  'snow leopard',
  'kingfisher',
  'axolotl',
  'mantis shrimp',
] as const
