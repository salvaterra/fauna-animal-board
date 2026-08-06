import type {
  AnimalDetail,
  AnimalPhoto,
  PhotoDetail,
  PhotoResult,
  SearchResponse,
  SpeciesResult,
} from '../types'
import { cleanMediaUrl, toGridImageUrl } from '../lib/mediaUrl'
import { createAsyncCache, searchCacheKey } from '../lib/asyncCache'
import { animalPhotoIdentityKeys, dedupePhotosByUrl } from './photoUtils'
import {
  isPrehistoricText,
  rankPrehistoricPhotos,
  scoreLifeDepiction,
} from './prehistoric'
import {
  ACTION_WORDS,
  isSceneQuery,
  normalize,
  significantTokens,
  speciesSubject,
  tokens,
  tokensEqual,
} from './queryIntent'

export { isSceneQuery, speciesSubject } from './queryIntent'

const searchCache = createAsyncCache<SearchResponse>({ max: 40 })
const detailCache = createAsyncCache<AnimalDetail>({ max: 24 })

/** Sync peek for UI — skip loading flash on repeat searches. */
export function getCachedSearch(query: string): SearchResponse | null {
  const key = searchCacheKey(query)
  if (!key) return null
  return searchCache.peek(key) ?? null
}

const INAT = 'https://api.inaturalist.org/v1'
const WIKIDATA = 'https://www.wikidata.org/w/api.php'
const WIKI = 'https://en.wikipedia.org'
const ANIMALIA = 1

/** Cap on photographs shown in search results. */
const MAX_RESULT_PHOTOS = 60
/** Research-grade iNat observations to pull field photos from (API max 200). */
const INAT_OBS_PER_PAGE = 50
/** Extra observation page when the first page is full (more pictures). */
const INAT_OBS_PAGES = 2
/** Commons generator search max for anonymous clients. */
const COMMONS_SEARCH_LIMIT = 50
/** Openverse anonymous page_size max. */
const OPENVERSE_PAGE_SIZE = 20
/** Openverse pages to fetch for scene searches. */
const OPENVERSE_PAGES = 3

/**
 * Wikidata descriptions that indicate an animal entity (breed, taxon, etc.).
 * Geographic/political senses like "Pomeranian Voivodeship" fail this check.
 */
const ANIMAL_DESCRIPTION =
  /\b(dog breed|cat breed|breed of dog|breed of cat|breed of|species of|genus of|of the genus|subspecies of|taxon|family of .+|order of .+|class of .+|species of mammal|species of bird|species of fish|species of reptile|species of amphibian|species of insect|species of|mammal species|bird species|wildlife|canine|feline|equine|livestock|dinosaur|dinosaurs|theropod|sauropod|pterosaur|mosasaur|extinct genus|extinct species|fossil taxa)\b/i

const NON_ANIMAL_DESCRIPTION =
  /\b(video game|film|album|song|company|university|voivodeship|constituency|language|journal|newspaper|ship|aircraft|tank|surname|given name|commune|city|town|village|fictional character|asteroid)\b/i

/**
 * Commons search biased toward life restorations for dinosaurs / prehistoric taxa.
 * Wikipedia article galleries are mostly skeletons and holotypes.
 */
async function commonsLifePhotos(
  name: string,
  scientificName: string | null,
  entityId: string,
): Promise<PhotoResult[]> {
  const subject =
    (scientificName && !/\b(genus|species|extinct|dinosaur)/i.test(scientificName)
      ? scientificName.split(/\s+/)[0]
      : null) ||
    name.replace(/^T\.?\s*rex$/i, 'Tyrannosaurus').split(/\s+/)[0]

  if (!subject || subject.length < 3) return []

  const search = `${subject} (life reconstruction OR life restoration OR "TD.png" OR restoration OR profile)`
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: search,
    gsrnamespace: '6',
    gsrlimit: String(COMMONS_SEARCH_LIMIT),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '500',
    format: 'json',
    origin: '*',
  })

  try {
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`)
    if (!res.ok) return []
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number
            title: string
            imageinfo?: Array<{
              url?: string
              thumburl?: string
              extmetadata?: Record<string, { value?: string }>
            }>
          }
        >
      }
    }

    const subjectNorm = normalize(subject)
    const photos: PhotoResult[] = []
    for (const page of Object.values(data.query?.pages ?? {})) {
      const info = page.imageinfo?.[0]
      const pair = toPhotoPair(info?.url, info?.thumburl)
      if (!pair) continue
      if (
        !/\.(jpe?g|png|webp)/i.test(page.title) &&
        !/\.(jpe?g|png|webp)/i.test(pair.url)
      ) {
        continue
      }
      const title = page.title.replace(/^File:/, '').replace(/\.[^.]+$/, '')
      if (!normalize(title).includes(subjectNorm)) continue
      if (scoreLifeDepiction(title) < 0) continue

      const artist =
        info?.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, '') ||
        'Wikimedia Commons'
      const license =
        info?.extmetadata?.LicenseShortName?.value ||
        info?.extmetadata?.License?.value ||
        'Wikimedia'
      const id = `commons-life-${page.pageid}`
      photos.push({
        kind: 'photo',
        id,
        name: title,
        scientificName: `by ${artist}`,
        photo: {
          id,
          url: pair.url,
          mediumUrl: pair.mediumUrl,
          attribution: artist,
        },
        sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
        license,
        creator: artist,
        entityId,
      })
    }

    return rankPrehistoricPhotos(photos)
  } catch {
    return []
  }
}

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

type WikiSearchHit = {
  id: string
  label: string
  description: string
  wikipediaTitle: string | null
  aliases: string[]
  /** Latin / scientific name from Wikidata P225 when available */
  scientificName: string | null
  /** iNaturalist taxon id from Wikidata P3151 when available */
  inatTaxonId: number | null
}

type WikiMediaItem = {
  title?: string
  type?: string
  caption?: { text?: string } | string | null
  srcset?: Array<{ src: string; scale?: string }>
  original?: { source?: string }
  thumbnail?: { source?: string }
}

/** Make media URLs safe for <img>: https absolute, no tracking junk. */
function toAbsoluteMediaUrl(url: string | null | undefined): string | null {
  return cleanMediaUrl(url)
}

function toPhotoPair(
  full: string | null | undefined,
  thumb?: string | null,
): { url: string; mediumUrl: string } | null {
  const absFull = toAbsoluteMediaUrl(full || thumb)
  const absThumb =
    toGridImageUrl(thumb || full) || toGridImageUrl(absFull) || absFull
  if (!absFull && !absThumb) return null
  return {
    url: absFull || absThumb!,
    mediumUrl: absThumb || absFull!,
  }
}

function wikiTitleFromUrl(url?: string | null): string | null {
  if (!url) return null
  const marker = '/wiki/'
  const idx = url.indexOf(marker)
  if (idx === -1) return null
  return decodeURIComponent(url.slice(idx + marker.length))
}

function toINatPhoto(photo: INatPhoto, fallbackId: number | string = 0): AnimalPhoto | null {
  const pair = toPhotoPair(
    photo.large_url || photo.original_url || photo.url,
    photo.medium_url ||
      photo.url?.replace('square', 'medium') ||
      photo.square_url ||
      photo.url,
  )
  if (!pair) return null
  return {
    id: photo.id ?? fallbackId,
    url: pair.url,
    mediumUrl: pair.mediumUrl,
    attribution: photo.attribution || 'iNaturalist',
  }
}

function taxonCommonName(taxon: INatTaxon): string {
  return taxon.preferred_common_name || taxon.english_common_name || taxon.name
}

function scoreINatTaxon(query: string, taxon: INatTaxon): number {
  // This app is an animal board — drop plants/fungi early.
  if (/^(Plantae|Fungi)$/i.test(taxon.iconic_taxon_name ?? '')) return 0

  const q = normalize(query)
  const qTokens = significantTokens(query)
  if (!qTokens.length) return 0

  const common = normalize(taxonCommonName(taxon))
  const scientific = normalize(taxon.name)
  const commonTokens = tokens(common)

  let score = 0
  if (
    common === q ||
    scientific === q ||
    (qTokens.length === 1 &&
      commonTokens.length === 1 &&
      tokensEqual(commonTokens[0]!, qTokens[0]!))
  ) {
    score = common === q || scientific === q ? 100 : 96
  } else {
    const allIn = qTokens.every((qt) =>
      commonTokens.some((ct) => tokensEqual(ct, qt)),
    )
    const sciMatch = scientific === q || scientific.startsWith(`${q} `)

    if (!allIn && !sciMatch) return 0

    if (allIn && commonTokens.length === qTokens.length) score = 94
    else if (allIn) {
      const extra = commonTokens.length - qTokens.length
      const head = commonTokens.slice(0, qTokens.length)
      const startsWith = qTokens.every((qt, i) => tokensEqual(head[i]!, qt))
      const endsWith = qTokens.every(
        (qt, i) =>
          tokensEqual(
            commonTokens[commonTokens.length - qTokens.length + i]!,
            qt,
          ),
      )
      const phrase = qTokens.join(' ')
      const contiguous = common.includes(phrase) || startsWith || endsWith

      // Keep under 94 after species bonus so weak prefix hits
      // ("lion's ear", "camel cricket") do not join when a primary match exists.
      // "dromedary" → "dromedary camel", "grizzly" → "grizzly bear"
      if (startsWith) score = 82 - Math.min(extra, 4) * 2
      // "camel" → "bactrian camel" / "dromedary camel"
      else if (endsWith) score = 86 - Math.min(extra, 5) * 3
      else if (contiguous) score = 52 - Math.min(extra, 5) * 5
      else score = 48 - extra * 5
    } else if (sciMatch) {
      score = 88
    } else score = 0
  }

  if (score < 70) return 0
  if (taxon.rank === 'species') score += 8
  else if (taxon.rank === 'subspecies') score += 4
  return score
}

function scoreWikiHit(query: string, hit: WikiSearchHit): number {
  if (!ANIMAL_DESCRIPTION.test(hit.description)) return 0
  if (NON_ANIMAL_DESCRIPTION.test(hit.description)) return 0

  const q = normalize(query)
  const qTokens = significantTokens(query)
  const candidates = [hit.label, hit.wikipediaTitle].filter(
    (value): value is string => Boolean(value),
  )
  // Aliases only when they equal the query (e.g. "dromedary"), not long
  // descriptive aliases like "dromedary pearly mussel".
  for (const alias of hit.aliases) {
    const normalized = normalize(alias)
    if (
      normalized === q ||
      (tokens(normalized).length === qTokens.length &&
        qTokens.every((qt, i) => tokensEqual(tokens(normalized)[i]!, qt)))
    ) {
      candidates.push(alias)
    }
  }

  let score = 0
  for (const candidate of candidates) {
    const label = normalize(candidate)
    const labelTokens = tokens(label)
    let next = 0

    if (label === q) next = 100
    else if (
      labelTokens.length === 1 &&
      qTokens.length === 1 &&
      tokensEqual(labelTokens[0]!, qTokens[0]!)
    ) {
      next = 96
    } else if (
      qTokens.every((qt) => labelTokens.some((lt) => tokensEqual(lt, qt)))
    ) {
      const head = labelTokens.slice(0, qTokens.length)
      const startsWith = qTokens.every((qt, i) => tokensEqual(head[i]!, qt))
      const endsWith = qTokens.every(
        (qt, i) =>
          tokensEqual(
            labelTokens[labelTokens.length - qTokens.length + i]!,
            qt,
          ),
      )
      if (labelTokens.length === qTokens.length) next = 94
      else if (startsWith || endsWith) next = 88
      else next = 72
    }

    if (next > score) score = next
  }

  if (score < 50) return 0
  if (
    /\b(dog breed|cat breed|species of|of the genus|genus of)\b/i.test(
      hit.description,
    )
  ) {
    score += 8
  }
  return score
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`Request failed (${res.status})`)
  return (await res.json()) as T
}

async function searchWikidataAnimals(query: string): Promise<WikiSearchHit[]> {
  const params = new URLSearchParams({
    action: 'wbsearchentities',
    search: query,
    language: 'en',
    uselang: 'en',
    type: 'item',
    limit: '10',
    format: 'json',
    origin: '*',
  })

  const data = await fetchJson<{
    search?: Array<{ id: string; label?: string; description?: string }>
  }>(`${WIKIDATA}?${params}`)

  const animalCandidates = (data.search ?? []).filter((item) => {
    const description = item.description || ''
    if (NON_ANIMAL_DESCRIPTION.test(description)) return false
    return ANIMAL_DESCRIPTION.test(description)
  })
  if (!animalCandidates.length) return []

  const ids = animalCandidates.map((item) => item.id).join('|')
  const entityParams = new URLSearchParams({
    action: 'wbgetentities',
    ids,
    props: 'labels|descriptions|aliases|sitelinks|claims',
    languages: 'en',
    sitefilter: 'enwiki',
    format: 'json',
    origin: '*',
  })

  const entityData = await fetchJson<{
    entities?: Record<
      string,
      {
        labels?: Record<string, { value?: string }>
        descriptions?: Record<string, { value?: string }>
        aliases?: Record<string, Array<{ value?: string }>>
        sitelinks?: Record<string, { title?: string }>
        claims?: Record<
          string,
          Array<{ mainsnak?: { datavalue?: { value?: unknown } } }>
        >
      }
    >
  }>(`${WIKIDATA}?${entityParams}`)

  const hits: WikiSearchHit[] = []
  for (const item of animalCandidates) {
    const entity = entityData.entities?.[item.id]
    const p225 = entity?.claims?.P225?.[0]?.mainsnak?.datavalue?.value
    const p3151 = entity?.claims?.P3151?.[0]?.mainsnak?.datavalue?.value
    const inatFromClaim =
      typeof p3151 === 'number'
        ? p3151
        : typeof p3151 === 'string' && /^\d+$/.test(p3151)
          ? Number(p3151)
          : null
    hits.push({
      id: item.id,
      label: entity?.labels?.en?.value || item.label || query,
      description:
        entity?.descriptions?.en?.value || item.description || '',
      wikipediaTitle: entity?.sitelinks?.enwiki?.title ?? null,
      aliases: (entity?.aliases?.en ?? [])
        .map((alias) => alias.value)
        .filter((value): value is string => Boolean(value)),
      scientificName: typeof p225 === 'string' ? p225 : null,
      inatTaxonId: inatFromClaim,
    })
  }

  return hits
    .map((hit) => ({ hit, score: scoreWikiHit(query, hit) }))
    .filter((row) => row.score >= 50)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.hit)
}

async function searchINatTaxa(query: string): Promise<Array<{ taxon: INatTaxon; score: number }>> {
  const q = normalize(query)
  if (!q) return []

  const autoParams = new URLSearchParams({ q, per_page: '20' })
  const searchParams = new URLSearchParams({
    q,
    is_active: 'true',
    taxon_id: String(ANIMALIA),
    per_page: '20',
    order: 'desc',
    order_by: 'observations_count',
  })

  const [autoRes, searchRes] = await Promise.all([
    fetch(`${INAT}/taxa/autocomplete?${autoParams}`),
    fetch(`${INAT}/taxa?${searchParams}`),
  ])

  const auto = autoRes.ok
    ? ((await autoRes.json()) as { results: INatTaxon[] }).results
    : []
  const search = searchRes.ok
    ? ((await searchRes.json()) as { results: INatTaxon[] }).results
    : []

  const byId = new Map<number, { taxon: INatTaxon; score: number }>()
  for (const taxon of [...auto, ...search]) {
    const score = scoreINatTaxon(q, taxon)
    if (score < 70) continue
    const existing = byId.get(taxon.id)
    if (!existing || score > existing.score) byId.set(taxon.id, { taxon, score })
  }

  return [...byId.values()].sort(
    (a, b) =>
      b.score - a.score ||
      (b.taxon.observations_count ?? 0) - (a.taxon.observations_count ?? 0),
  )
}

async function wikiSummary(title: string): Promise<{
  title: string
  description: string | null
  extract: string | null
  thumbnail: string | null
  url: string | null
} | null> {
  try {
    const data = await fetchJson<{
      title?: string
      description?: string
      extract?: string
      thumbnail?: { source?: string }
      content_urls?: { desktop?: { page?: string } }
      type?: string
    }>(`${WIKI}/api/rest_v1/page/summary/${encodeURIComponent(title)}`)

    if (data.type === 'disambiguation') return null

    return {
      title: data.title || title,
      description: data.description ?? null,
      extract: data.extract ?? null,
      thumbnail: toAbsoluteMediaUrl(data.thumbnail?.source) ?? null,
      url: data.content_urls?.desktop?.page ?? `${WIKI}/wiki/${encodeURIComponent(title)}`,
    }
  } catch {
    return null
  }
}

async function wikiMediaPhotos(
  title: string,
  entityId: string,
  options: { preferLife?: boolean } = {},
): Promise<PhotoResult[]> {
  try {
    const data = await fetchJson<{ items?: WikiMediaItem[] }>(
      `${WIKI}/api/rest_v1/page/media-list/${encodeURIComponent(title)}`,
    )

    const photos: PhotoResult[] = []
    for (const [index, item] of (data.items ?? []).entries()) {
      if (item.type && item.type !== 'image') continue

      const largest =
        item.original?.source ||
        item.srcset?.[item.srcset.length - 1]?.src ||
        item.thumbnail?.source
      // Prefer a mid-size srcset entry for the grid (avoid huge 1280px+ loads).
      const mid =
        item.srcset?.find((s) => s.scale === '1.5x')?.src ||
        item.srcset?.find((s) => /\/(640|800|960)px-/i.test(s.src))?.src ||
        item.thumbnail?.source ||
        item.srcset?.[0]?.src ||
        largest

      if (!largest && !mid) continue
      // Skip diagrams, range maps, and status icons.
      const file = item.title || largest || ''
      if (/\.(svg|gif)$/i.test(file)) continue
      if (/status_|iucn|range_map|cladogram|logo/i.test(file)) continue

      const pair = toPhotoPair(largest, mid)
      if (!pair) continue

      const caption =
        typeof item.caption === 'string'
          ? item.caption
          : item.caption?.text || null
      const name =
        caption ||
        (item.title || 'Photograph').replace(/^File:/, '').replace(/\.[^.]+$/, '')

      if (options.preferLife) {
        const score = scoreLifeDepiction(`${name} ${caption ?? ''} ${file}`)
        if (score < 0) continue
      }

      const id = `wiki-media-${entityId}-${index}`
      photos.push({
        kind: 'photo',
        id,
        name,
        scientificName: 'Wikipedia',
        photo: {
          id,
          url: pair.url,
          mediumUrl: pair.mediumUrl,
          attribution: 'Wikipedia / Wikimedia Commons',
          caption,
        },
        sourceUrl: item.title
          ? `https://commons.wikimedia.org/wiki/${encodeURIComponent(item.title)}`
          : `${WIKI}/wiki/${encodeURIComponent(title)}`,
        license: 'See source page',
        creator: null,
        entityId,
      })
    }
    return options.preferLife ? rankPrehistoricPhotos(photos) : photos
  } catch {
    return []
  }
}

async function inatObservationPhotos(
  taxonId: number,
  entityId: string,
): Promise<PhotoResult[]> {
  try {
    const obsUrls = Array.from({ length: INAT_OBS_PAGES }, (_, page) => {
      const params = new URLSearchParams({
        taxon_id: String(taxonId),
        photos: 'true',
        quality_grade: 'research',
        per_page: String(INAT_OBS_PER_PAGE),
        order_by: 'votes',
        page: String(page + 1),
      })
      return `${INAT}/observations?${params}`
    })

    const [taxonRes, ...obsResponses] = await Promise.all([
      fetch(`${INAT}/taxa/${taxonId}`),
      ...obsUrls.map((url) => fetch(url)),
    ])

    const photos: PhotoResult[] = []
    const seen = new Set<string>()

    const push = (
      converted: AnimalPhoto | null,
      sourceUrl: string,
      name = 'Field photograph',
    ) => {
      if (!converted) return
      const keys = animalPhotoIdentityKeys(converted)
      if (keys.length === 0) keys.push(`url:${converted.url}`)
      if (keys.some((key) => seen.has(key))) return
      for (const key of keys) seen.add(key)
      photos.push({
        kind: 'photo',
        id: `inat-photo-${converted.id}`,
        name,
        scientificName: 'iNaturalist',
        photo: converted,
        sourceUrl,
        license: 'iNaturalist',
        creator: null,
        entityId,
      })
    }

    if (taxonRes.ok) {
      const taxonData = (await taxonRes.json()) as { results: INatTaxon[] }
      const taxon = taxonData.results[0]
      if (taxon) {
        push(
          taxon.default_photo
            ? toINatPhoto(taxon.default_photo, taxon.default_photo.id ?? taxon.id)
            : null,
          `https://www.inaturalist.org/taxa/${taxonId}`,
          taxonCommonName(taxon),
        )
        for (const entry of taxon.taxon_photos ?? []) {
          push(
            toINatPhoto(entry.photo, entry.photo.id ?? photos.length),
            `https://www.inaturalist.org/taxa/${taxonId}`,
            taxonCommonName(taxon),
          )
        }
      }
    }

    for (const res of obsResponses) {
      if (!res.ok) continue
      const data = (await res.json()) as {
        results: Array<{ id: number; photos?: INatPhoto[] }>
      }
      for (const obs of data.results) {
        for (const photo of obs.photos ?? []) {
          push(
            toINatPhoto(photo, photo.id ?? obs.id),
            `https://www.inaturalist.org/observations/${obs.id}`,
          )
        }
      }
    }

    return photos
  } catch {
    return []
  }
}

/**
 * Attach an iNaturalist taxon to a Wikidata hit.
 * Many animal items (e.g. Q144 "dog") lack P225/P3151, so also match by
 * common name / alias against already-scored iNat search hits.
 */
function linkInatForWikiHit(
  hit: WikiSearchHit,
  inatByScientific: Map<string, INatTaxon>,
  inatById: Map<number, INatTaxon>,
  inatHits: Array<{ taxon: INatTaxon; score: number }>,
): INatTaxon | undefined {
  if (hit.inatTaxonId != null) {
    const byId = inatById.get(hit.inatTaxonId)
    if (byId) return byId
  }

  if (hit.scientificName) {
    const bySci = inatByScientific.get(normalize(hit.scientificName))
    if (bySci) return bySci
  }

  const names = new Set<string>([
    normalize(hit.label),
    ...hit.aliases.map((alias) => normalize(alias)),
  ])

  for (const { taxon, score } of inatHits) {
    if (score < 88) continue
    const common = normalize(taxonCommonName(taxon))
    if (names.has(common)) return taxon
  }

  // Single-word labels like "dog" → "Domestic Dog" / "cat" → "Domestic Cat".
  const labelTokens = significantTokens(hit.label)
  if (labelTokens.length === 1) {
    const token = labelTokens[0]!
    let best: { taxon: INatTaxon; score: number } | undefined
    for (const entry of inatHits) {
      if (entry.score < 88) continue
      const commonTokens = tokens(normalize(taxonCommonName(entry.taxon)))
      const endsWith = commonTokens[commonTokens.length - 1] === token
      const contains = commonTokens.some((t) => tokensEqual(t, token))
      if (!endsWith && !contains) continue
      if (!best || entry.score > best.score) best = entry
    }
    if (best) return best.taxon
  }

  return undefined
}

/**
 * Resolve the query to animal entities first, then attach only photos that
 * belong to those entities (Wikipedia page media + iNaturalist observations).
 * Free-text CC image search is intentionally not used for species names —
 * it returns castles, choirs, and other non-animal hits for names like
 * "Pomeranian". Scene queries use a separate entity-validated photo search.
 */
async function resolveSpecies(query: string): Promise<SpeciesResult[]> {
  const [wikiHits, inatHits] = await Promise.all([
    searchWikidataAnimals(query).catch(() => [] as WikiSearchHit[]),
    searchINatTaxa(query).catch(() => [] as Array<{ taxon: INatTaxon; score: number }>),
  ])

  const results: SpeciesResult[] = []
  const seenNames = new Set<string>()

  // Map scientific name / id → iNat taxon for linking Wikidata entities.
  const inatByScientific = new Map<string, INatTaxon>()
  const inatById = new Map<number, INatTaxon>()
  for (const { taxon } of inatHits) {
    inatByScientific.set(normalize(taxon.name), taxon)
    inatById.set(taxon.id, taxon)
  }

  // Also resolve scientific names / explicit iNat ids from Wikidata.
  await Promise.all(
    wikiHits.slice(0, 4).map(async (hit) => {
      if (hit.inatTaxonId != null && !inatById.has(hit.inatTaxonId)) {
        try {
          const res = await fetch(`${INAT}/taxa/${hit.inatTaxonId}`)
          if (res.ok) {
            const data = (await res.json()) as { results: INatTaxon[] }
            const taxon = data.results[0]
            if (taxon) {
              inatById.set(taxon.id, taxon)
              inatByScientific.set(normalize(taxon.name), taxon)
            }
          }
        } catch {
          // ignore
        }
      }
      if (!hit.scientificName || inatByScientific.has(normalize(hit.scientificName))) {
        return
      }
      try {
        const found = await searchINatTaxa(hit.scientificName)
        const exact = found.find(
          ({ taxon }) => normalize(taxon.name) === normalize(hit.scientificName!),
        )
        if (exact) {
          inatByScientific.set(normalize(hit.scientificName), exact.taxon)
          inatById.set(exact.taxon.id, exact.taxon)
        }
      } catch {
        // ignore
      }
    }),
  )

  // Prefer Wikidata animal entities (covers breeds like Pomeranian).
  for (const hit of wikiHits.slice(0, 6)) {
    const summary = hit.wikipediaTitle
      ? await wikiSummary(hit.wikipediaTitle)
      : null

    const linkedInat = linkInatForWikiHit(
      hit,
      inatByScientific,
      inatById,
      inatHits,
    )

    const prehistoric = isPrehistoricText(
      hit.label,
      hit.description,
      hit.scientificName,
      summary?.description,
      summary?.extract,
    )

    let thumb =
      summary?.thumbnail ||
      (linkedInat?.default_photo
        ? toINatPhoto(linkedInat.default_photo, linkedInat.id)?.mediumUrl
        : null)

    // Wikipedia lead images for dinosaurs are usually skeletons — prefer life art.
    if (prehistoric) {
      const life = await commonsLifePhotos(
        hit.label,
        hit.scientificName,
        `wd:${hit.id}`,
      )
      if (life[0]) {
        thumb = life[0].photo.mediumUrl
      } else if (hit.wikipediaTitle) {
        const media = await wikiMediaPhotos(hit.wikipediaTitle, `wd:${hit.id}`, {
          preferLife: true,
        })
        if (media[0]) thumb = media[0].photo.mediumUrl
      }
      // Drop fossil lead thumbs when we still only have a skeleton URL.
      if (thumb && scoreLifeDepiction(thumb) < 0) {
        thumb = life[0]?.photo.mediumUrl ?? null
      }
    }

    if (!thumb) {
      if (!hit.wikipediaTitle) continue
      const media = await wikiMediaPhotos(hit.wikipediaTitle, `wd:${hit.id}`, {
        preferLife: prehistoric,
      })
      if (!media[0]) continue
      const key = normalize(hit.label)
      if (seenNames.has(key)) continue
      seenNames.add(key)
      if (linkedInat) seenNames.add(normalize(taxonCommonName(linkedInat)))
      results.push({
        kind: 'species',
        id: `wd:${hit.id}`,
        name: hit.label,
        scientificName: hit.scientificName || hit.description,
        rank: /breed/i.test(hit.description) ? 'breed' : 'taxon',
        description: summary?.extract ?? hit.description,
        photo: media[0].photo,
        wikipediaTitle: hit.wikipediaTitle,
        inatId: prehistoric ? null : (linkedInat?.id ?? hit.inatTaxonId),
        wikidataId: hit.id,
        observationsCount: linkedInat?.observations_count ?? 0,
      })
      continue
    }

    const key = normalize(hit.label)
    if (seenNames.has(key)) continue
    seenNames.add(key)
    if (linkedInat) seenNames.add(normalize(taxonCommonName(linkedInat)))

    results.push({
      kind: 'species',
      id: `wd:${hit.id}`,
      name: summary?.title || hit.label,
      scientificName: hit.scientificName || hit.description,
      rank: /breed/i.test(hit.description) ? 'breed' : 'taxon',
      description: summary?.extract ?? hit.description,
      photo: {
        id: `wd-thumb-${hit.id}`,
        url: thumb,
        mediumUrl: thumb,
        attribution: 'Wikipedia',
      },
      wikipediaTitle: hit.wikipediaTitle || summary?.title || null,
      inatId: prehistoric ? null : (linkedInat?.id ?? hit.inatTaxonId),
      wikidataId: hit.id,
      observationsCount: linkedInat?.observations_count ?? 0,
    })
  }

  // Add iNaturalist wildlife taxa not already covered by label.
  for (const { taxon } of inatHits.slice(0, 8)) {
    const name = taxonCommonName(taxon)
    const key = normalize(name)
    if (seenNames.has(key)) continue
    // Skip weak "lion*" plants/fungi when a primary animal already matched.
    if (results.length > 0 && scoreINatTaxon(query, taxon) < 94) continue
    const photo = taxon.default_photo
      ? toINatPhoto(taxon.default_photo, taxon.id)
      : null
    if (!photo) continue
    seenNames.add(key)

    results.push({
      kind: 'species',
      id: `inat:${taxon.id}`,
      name,
      scientificName: taxon.name,
      rank: taxon.rank,
      description: null,
      photo,
      wikipediaTitle: wikiTitleFromUrl(taxon.wikipedia_url),
      inatId: taxon.id,
      wikidataId: null,
      observationsCount: taxon.observations_count ?? 0,
    })
  }

  return results
}

const SCENE_NOISE =
  /\b(football|soccer|baseball|basketball|running back|university|college|team|mascot|sculpture|statue|coat of arms|bank|hotel|courthouse|choir|lancers|battery|painting|painter|fresco|mosaic|heraldic|ostracon|bus|express|dare|ribbon week|gorgon|chariot)\b/i

function scoreScenePhoto(
  query: string,
  entity: SpeciesResult,
  title: string,
  extra = '',
): number {
  const haystack = normalize(`${title} ${extra}`)
  const animalTokens = significantTokens(entity.name)
  const sciTokens = significantTokens(entity.scientificName).filter(
    (t) => t.length > 3,
  )
  const actionTokens = tokens(query).filter(
    (t) => ACTION_WORDS.has(t) && t.length > 2,
  )

  if (SCENE_NOISE.test(title) || SCENE_NOISE.test(extra)) return 0

  const hasAnimal = animalTokens.every((t) =>
    new RegExp(`(?:^|\\s)${t}(?:\\s|$)`).test(haystack),
  )
  const hasScientific =
    sciTokens.length > 0 &&
    sciTokens.every((t) => haystack.includes(t))

  if (!hasAnimal && !hasScientific) return 0

  let score = hasAnimal ? 40 : 25
  let actions = 0
  for (const action of actionTokens) {
    if (haystack.includes(action)) {
      actions += 1
      score += 30
    }
  }

  // Scene queries require the action word in the photo metadata.
  if (actionTokens.length > 0 && actions === 0) return 0

  if (haystack.includes(normalize(query))) score += 20
  return score
}

async function searchOpenverseScene(
  query: string,
  entity: SpeciesResult,
): Promise<Array<{ result: PhotoResult; score: number }>> {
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
  }

  const pageUrls = Array.from({ length: OPENVERSE_PAGES }, (_, page) => {
    const params = new URLSearchParams({
      q: query,
      page_size: String(OPENVERSE_PAGE_SIZE),
      page: String(page + 1),
      category: 'photograph',
    })
    return `https://api.openverse.org/v1/images/?${params}`
  })

  const responses = await Promise.all(pageUrls.map((url) => fetch(url)))
  const images: OpenverseImage[] = []
  for (const res of responses) {
    if (!res.ok) continue
    const data = (await res.json()) as { results?: OpenverseImage[] }
    images.push(...(data.results ?? []))
  }

  const scored: Array<{ result: PhotoResult; score: number }> = []
  for (const image of images) {
    const absFull = toAbsoluteMediaUrl(image.url || image.thumbnail)
    const absThumb = toAbsoluteMediaUrl(image.thumbnail) || absFull
    if (!absFull && !absThumb) continue
    const score = scoreScenePhoto(
      query,
      entity,
      image.title || '',
      image.description || '',
    )
    if (score < 50) continue
    const id = `ov-${image.id}`
    scored.push({
      score,
      result: {
        kind: 'photo',
        id,
        name: image.title?.trim() || entity.name,
        scientificName: image.creator ? `by ${image.creator}` : 'Openverse',
        photo: {
          id,
          url: absFull || absThumb!,
          mediumUrl: absThumb || absFull!,
          attribution:
            image.attribution ||
            [image.creator, image.license ? `CC ${image.license}` : null]
              .filter(Boolean)
              .join(' · ') ||
            'Openverse',
        },
        sourceUrl: image.foreign_landing_url || absFull || absThumb!,
        license: image.license
          ? `CC ${image.license}${image.license_version ? ` ${image.license_version}` : ''}`
          : 'Unknown',
        creator: image.creator ?? null,
        entityId: entity.id,
      },
    })
  }
  return scored
}

async function searchCommonsScene(
  query: string,
  entity: SpeciesResult,
): Promise<Array<{ result: PhotoResult; score: number }>> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrnamespace: '6',
    gsrlimit: String(COMMONS_SEARCH_LIMIT),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '500',
    format: 'json',
    origin: '*',
  })
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`)
  if (!res.ok) return []
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          pageid: number
          title: string
          imageinfo?: Array<{
            url?: string
            thumburl?: string
            extmetadata?: Record<string, { value?: string }>
          }>
        }
      >
    }
  }

  const scored: Array<{ result: PhotoResult; score: number }> = []
  for (const page of Object.values(data.query?.pages ?? {})) {
    const info = page.imageinfo?.[0]
    const pair = toPhotoPair(info?.url, info?.thumburl)
    if (!pair) continue
    if (
      !/\.(jpe?g|png|webp)/i.test(page.title) &&
      !/\.(jpe?g|png|webp)/i.test(pair.url)
    ) {
      continue
    }
    const title = page.title.replace(/^File:/, '').replace(/\.[^.]+$/, '')
    const artist =
      info?.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, '') ||
      'Wikimedia Commons'
    const license =
      info?.extmetadata?.LicenseShortName?.value ||
      info?.extmetadata?.License?.value ||
      'Wikimedia'
    const score = scoreScenePhoto(query, entity, title, artist)
    if (score < 50) continue
    const id = `commons-${page.pageid}`
    scored.push({
      score,
      result: {
        kind: 'photo',
        id,
        name: title,
        scientificName: `by ${artist}`,
        photo: {
          id,
          url: pair.url,
          mediumUrl: pair.mediumUrl,
          attribution: artist,
        },
        sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
        license,
        creator: artist,
        entityId: entity.id,
      },
    })
  }
  return scored
}

/**
 * Scene photo search: keyword search is allowed ONLY after an animal entity
 * is resolved, and every photo must mention that animal + the action word.
 * This finds "Serengeti Lion Running" without reopening the Pomeranian-castle hole.
 */
async function searchScenePhotos(
  query: string,
  entity: SpeciesResult,
): Promise<PhotoResult[]> {
  const [openverse, commons] = await Promise.all([
    searchOpenverseScene(query, entity).catch(() => []),
    searchCommonsScene(query, entity).catch(() => []),
  ])

  const merged = [...openverse, ...commons]
    .sort((a, b) => b.score - a.score)
    .map((item) => item.result)
  return dedupePhotosByUrl(merged).slice(0, MAX_RESULT_PHOTOS)
}

async function photosForEntity(entity: SpeciesResult): Promise<PhotoResult[]> {
  const prehistoric = isPrehistoricText(
    entity.name,
    entity.scientificName,
    entity.description,
  )

  if (prehistoric) {
    const [life, wiki] = await Promise.all([
      commonsLifePhotos(entity.name, entity.scientificName, entity.id),
      entity.wikipediaTitle
        ? wikiMediaPhotos(entity.wikipediaTitle, entity.id, { preferLife: true })
        : Promise.resolve([] as PhotoResult[]),
    ])

    const ranked = rankPrehistoricPhotos(dedupePhotosByUrl([...life, ...wiki]))
    if (ranked.length > 0) return ranked

    if (entity.wikipediaTitle) {
      return wikiMediaPhotos(entity.wikipediaTitle, entity.id)
    }
    return []
  }

  let inatId = entity.inatId
  // Safety net when Wikidata lacked P225/P3151 and name-linking missed.
  if (inatId == null) {
    try {
      const hits = await searchINatTaxa(entity.name)
      const best = hits.find((row) => row.score >= 88)
      if (best) inatId = best.taxon.id
    } catch {
      // ignore
    }
  }

  const buckets = await Promise.all([
    entity.wikipediaTitle
      ? wikiMediaPhotos(entity.wikipediaTitle, entity.id)
      : Promise.resolve([] as PhotoResult[]),
    inatId != null
      ? inatObservationPhotos(inatId, entity.id)
      : Promise.resolve([] as PhotoResult[]),
  ])

  const merged = dedupePhotosByUrl([...buckets[0], ...buckets[1]])

  if (entity.photo && !merged.some((p) => p.photo.url.split('?')[0] === entity.photo.url.split('?')[0])) {
    merged.unshift({
      kind: 'photo',
      id: `entity-thumb-${entity.id}`,
      name: entity.name,
      scientificName: entity.scientificName,
      photo: entity.photo,
      sourceUrl: entity.wikipediaTitle
        ? `${WIKI}/wiki/${encodeURIComponent(entity.wikipediaTitle)}`
        : 'https://www.inaturalist.org',
      license: 'See source',
      creator: null,
      entityId: entity.id,
    })
  }

  return merged
}

/**
 * Core pipeline:
 * 1. Detect species vs scene intent
 * 2. Resolve animal entities (Wikidata animal senses + iNaturalist taxa)
 * 3. Species mode → photos from that entity's pages only
 * 4. Scene mode → entity-validated phrase photo search (animal + action required)
 */
export async function searchAnimals(query: string): Promise<SearchResponse> {
  const trimmed = query.trim()
  if (!trimmed) {
    return {
      mode: 'species',
      query: '',
      speciesQuery: '',
      species: [],
      photos: [],
    }
  }

  const key = searchCacheKey(trimmed)
  return searchCache.getOrLoad(key, () => loadSearchAnimals(trimmed))
}

async function loadSearchAnimals(trimmed: string): Promise<SearchResponse> {
  const scene = isSceneQuery(trimmed)
  const subject = speciesSubject(trimmed)
  let species = await resolveSpecies(subject)

  // Scene searches should spotlight the primary animal, not "lion's ear" plants.
  if (scene) {
    species = species.slice(0, 1)
  }

  let photos: PhotoResult[] = []
  if (species[0]) {
    if (scene) {
      photos = await searchScenePhotos(trimmed, species[0])
      // If phrase search finds nothing, fall back to entity gallery (still the right animal).
      if (photos.length === 0) {
        photos = await photosForEntity(species[0])
      }
    } else {
      photos = await photosForEntity(species[0])
    }
  }

  return {
    mode: scene ? 'scene' : 'species',
    query: trimmed,
    speciesQuery: subject,
    species,
    photos: dedupePhotosByUrl(photos).slice(0, MAX_RESULT_PHOTOS),
  }
}

export async function getAnimalDetail(id: string): Promise<AnimalDetail> {
  return detailCache.getOrLoad(id, () => loadAnimalDetail(id))
}

async function loadAnimalDetail(id: string): Promise<AnimalDetail> {
  if (id.startsWith('inat:')) {
    const taxonId = Number(id.slice(5))
    const [taxonRes, obsPage1, obsPage2] = await Promise.all([
      fetch(`${INAT}/taxa/${taxonId}`),
      fetch(
        `${INAT}/observations?taxon_id=${taxonId}&photos=true&quality_grade=research&per_page=${INAT_OBS_PER_PAGE}&order_by=votes&page=1`,
      ),
      fetch(
        `${INAT}/observations?taxon_id=${taxonId}&photos=true&quality_grade=research&per_page=${INAT_OBS_PER_PAGE}&order_by=votes&page=2`,
      ),
    ])
    if (!taxonRes.ok) throw new Error('Unable to load this animal.')
    const taxonData = (await taxonRes.json()) as { results: INatTaxon[] }
    const taxon = taxonData.results[0]
    if (!taxon) throw new Error('Animal not found.')

    const photos: AnimalPhoto[] = []
    const seen = new Set<string>()
    const push = (photo: AnimalPhoto | null) => {
      if (!photo) return
      const keys = animalPhotoIdentityKeys(photo)
      if (keys.length === 0) keys.push(`url:${photo.url}`)
      if (keys.some((key) => seen.has(key))) return
      for (const key of keys) seen.add(key)
      photos.push(photo)
    }

    push(taxon.default_photo ? toINatPhoto(taxon.default_photo, taxon.id) : null)
    for (const entry of taxon.taxon_photos ?? []) {
      push(toINatPhoto(entry.photo, entry.photo.id ?? photos.length))
    }
    for (const obsRes of [obsPage1, obsPage2]) {
      if (!obsRes.ok) continue
      const obsData = (await obsRes.json()) as {
        results: Array<{ id: number; photos?: INatPhoto[] }>
      }
      for (const obs of obsData.results) {
        for (const photo of obs.photos ?? []) {
          push(toINatPhoto(photo, photo.id ?? obs.id))
        }
      }
    }

    let wikipediaSummary: string | null = null
    const title = wikiTitleFromUrl(taxon.wikipedia_url)
    if (title) {
      const summary = await wikiSummary(title)
      wikipediaSummary = summary?.extract ?? null
    }

    return {
      id,
      name: taxonCommonName(taxon),
      scientificName: taxon.name,
      rank: taxon.rank,
      description: null,
      wikipediaSummary,
      wikipediaUrl: taxon.wikipedia_url ?? null,
      photos,
      observationsCount: taxon.observations_count ?? 0,
    }
  }

  if (id.startsWith('wd:')) {
    const qid = id.slice(3)
    const entityData = await fetchJson<{
      entities?: Record<
        string,
        {
          labels?: Record<string, { value?: string }>
          descriptions?: Record<string, { value?: string }>
          sitelinks?: Record<string, { title?: string }>
        }
      >
    }>(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`)

    const entity = entityData.entities?.[qid]
    if (!entity) throw new Error('Animal not found.')

    const name = entity.labels?.en?.value || qid
    const description = entity.descriptions?.en?.value || null
    const wikipediaTitle = entity.sitelinks?.enwiki?.title || null
    const summary = wikipediaTitle ? await wikiSummary(wikipediaTitle) : null
    const prehistoric = isPrehistoricText(name, description, summary?.extract)

    let photos: AnimalPhoto[] = []
    if (prehistoric) {
      const life = await commonsLifePhotos(name, null, id)
      const media = wikipediaTitle
        ? await wikiMediaPhotos(wikipediaTitle, id, { preferLife: true })
        : []
      const ranked = rankPrehistoricPhotos([...life, ...media])
      photos = ranked.map((item) => item.photo)
    } else {
      const media = wikipediaTitle ? await wikiMediaPhotos(wikipediaTitle, id) : []
      photos = media.map((item) => item.photo)
      if (summary?.thumbnail && !photos.some((p) => p.url === summary.thumbnail)) {
        photos.unshift({
          id: `wd-thumb-${qid}`,
          url: summary.thumbnail,
          mediumUrl: summary.thumbnail,
          attribution: 'Wikipedia',
        })
      }
    }

    if (!photos.length && wikipediaTitle) {
      const media = await wikiMediaPhotos(wikipediaTitle, id)
      photos = media.map((item) => item.photo)
    }

    if (!photos.length) throw new Error('No photographs found for this animal.')

    return {
      id,
      name: summary?.title || name,
      scientificName: description || '',
      rank: /breed/i.test(description || '') ? 'breed' : 'taxon',
      description,
      wikipediaSummary: summary?.extract ?? null,
      wikipediaUrl: summary?.url ?? null,
      photos,
      observationsCount: 0,
    }
  }

  throw new Error('Unknown animal id.')
}

export async function getPhotoDetail(photo: PhotoResult): Promise<PhotoDetail> {
  return {
    ...photo,
    description: photo.photo.caption ?? null,
  }
}

