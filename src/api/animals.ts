import type {
  AnimalDetail,
  AnimalPhoto,
  PhotoDetail,
  PhotoResult,
  SearchResponse,
  SpeciesResult,
} from '../types'

const INAT = 'https://api.inaturalist.org/v1'
const WIKIDATA = 'https://www.wikidata.org/w/api.php'
const WIKI = 'https://en.wikipedia.org'
const ANIMALIA = 1

/**
 * Scene/action words. Presence ⇒ scene mode ("lion running").
 * Also stripped to recover the animal subject.
 */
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

/**
 * Wikidata descriptions that indicate an animal entity (breed, taxon, etc.).
 * Geographic/political senses like "Pomeranian Voivodeship" fail this check.
 * Bare "animal" alone is too loose (matches video games); require stronger cues.
 */
const ANIMAL_DESCRIPTION =
  /\b(dog breed|cat breed|breed of dog|breed of cat|breed of|species of|genus of|subspecies of|taxon|family of .+|order of .+|class of .+|species of mammal|species of bird|species of fish|species of reptile|species of amphibian|species of insect|species of|mammal species|bird species|wildlife|canine|feline|equine|livestock|dinosaur|dinosaurs|theropod|sauropod|pterosaur|mosasaur|extinct genus|extinct species|fossil taxa)\b/i

const NON_ANIMAL_DESCRIPTION =
  /\b(video game|film|album|song|company|university|voivodeship|constituency|language|journal|newspaper|ship|aircraft|tank|surname|given name|commune|city|town|village|fictional character|asteroid)\b/i

/** Extinct / prehistoric taxa whose Wikipedia pages are dominated by fossils. */
const PREHISTORIC_ENTITY =
  /\b(dinosaur|dinosaurs|theropod|sauropod|ceratops|ornithisch|stegosaur|ankylosaur|hadrosaur|pterosaur|mosasaur|plesiosaur|ichthyosaur|extinct genus|extinct species|fossil taxa|prehistoric)\b/i

/** Filenames/captions that depict bones, mounts, or specimens — not living animals. */
const FOSSIL_MEDIA =
  /\b(skeleton|skeletal|skull|fossil|holotype|paratype|type specimen|bone|bones|cast|mount|mounted|vertebra|specimen|mandible|maxilla|jaw|tooth|teeth|dental|femur|tibia|pelvis|excavation|quarry|osteolog|dermal|skin impression|patholog|arm of|pelvis)\b/i

/** Filenames/captions that depict life restorations / living reconstructions. */
const LIFE_MEDIA =
  /\b(life[_\s-]?reconstr|life[_\s-]?restor|life reconstruction|life restoration|_td\.|\/td\.png|in life|flesh|feathered|living animal|artist(?:'|’)s impression)\b/i

function isPrehistoricText(...parts: Array<string | null | undefined>): boolean {
  return PREHISTORIC_ENTITY.test(parts.filter(Boolean).join(' '))
}

function photoText(photo: PhotoResult): string {
  return `${photo.name} ${photo.photo.caption ?? ''} ${photo.sourceUrl}`
}

/** Higher = better life depiction; strongly negative = bones/fossils. */
function scoreLifeDepiction(text: string): number {
  const hay = text.replace(/[_-]+/g, ' ')
  const fossil = FOSSIL_MEDIA.test(hay)
  const life = LIFE_MEDIA.test(hay)
  if (life && !fossil) return 100
  if (life && fossil) return -40 // e.g. "skull reconstruction"
  if (fossil) return -100
  // Profile / illustration PNGs without fossil keywords are often life art.
  if (/\b(profile|illustration|reconstruction|restoration|render)\b/i.test(hay)) {
    return 60
  }
  return 0
}

function rankPrehistoricPhotos(photos: PhotoResult[]): PhotoResult[] {
  return [...photos]
    .map((photo) => ({ photo, score: scoreLifeDepiction(photoText(photo)) }))
    .filter((row) => row.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.photo)
}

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
    gsrlimit: '24',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '900',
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
      const rawThumb = info?.thumburl || info?.url
      const absFull = toAbsoluteMediaUrl(info?.url || rawThumb)
      const absThumb = toAbsoluteMediaUrl(rawThumb) || absFull
      if (!absFull && !absThumb) continue
      if (
        !/\.(jpe?g|png|webp)/i.test(page.title) &&
        !/\.(jpe?g|png|webp)/i.test(absFull || absThumb || '')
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
          url: absFull || absThumb!,
          // Prefer full file for grid display — Commons thumbs are rate-limited
          // more often and were showing as broken while detail (full URL) worked.
          mediumUrl: absFull || absThumb!,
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
  /** Latin / scientific name from Wikidata P225 when available */
  scientificName: string | null
}

type WikiMediaItem = {
  title?: string
  type?: string
  caption?: { text?: string } | string | null
  srcset?: Array<{ src: string; scale?: string }>
  original?: { source?: string }
  thumbnail?: { source?: string }
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Make media URLs safe for <img>: https absolute, no tracking junk. */
function toAbsoluteMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null
  let next = url.trim()
  if (!next) return null
  if (next.startsWith('//')) next = `https:${next}`
  try {
    const parsed = new URL(next)
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.startsWith('utm_')) parsed.searchParams.delete(key)
    }
    const query = parsed.searchParams.toString()
    return `${parsed.origin}${parsed.pathname}${query ? `?${query}` : ''}`
  } catch {
    return next
  }
}


function tokens(text: string): string[] {
  return normalize(text).split(' ').filter(Boolean)
}

function significantTokens(text: string): string[] {
  return tokens(text).filter((t) => !ACTION_WORDS.has(t) && t.length > 1)
}

export function isSceneQuery(query: string): boolean {
  const parts = tokens(query)
  return parts.length >= 2 && parts.some((part) => ACTION_WORDS.has(part))
}

export function speciesSubject(query: string): string {
  return significantTokens(query).join(' ') || normalize(query)
}

function wikiTitleFromUrl(url?: string | null): string | null {
  if (!url) return null
  const marker = '/wiki/'
  const idx = url.indexOf(marker)
  if (idx === -1) return null
  return decodeURIComponent(url.slice(idx + marker.length))
}

function toINatPhoto(photo: INatPhoto, fallbackId: number | string = 0): AnimalPhoto | null {
  const medium = toAbsoluteMediaUrl(
    photo.medium_url ||
      photo.url?.replace('square', 'medium') ||
      photo.square_url ||
      photo.url,
  )
  const large = toAbsoluteMediaUrl(
    photo.large_url ||
      photo.original_url ||
      photo.url?.replace('square', 'large') ||
      medium,
  )
  if (!medium && !large) return null
  return {
    id: photo.id ?? fallbackId,
    url: large || medium!,
    mediumUrl: medium || large!,
    attribution: photo.attribution || 'iNaturalist',
  }
}

function taxonCommonName(taxon: INatTaxon): string {
  return taxon.preferred_common_name || taxon.english_common_name || taxon.name
}

function scoreINatTaxon(query: string, taxon: INatTaxon): number {
  const q = normalize(query)
  const qTokens = significantTokens(query)
  if (!qTokens.length) return 0

  const common = normalize(taxonCommonName(taxon))
  const scientific = normalize(taxon.name)
  const commonTokens = tokens(common)
  const commonSet = new Set(commonTokens)

  let score = 0
  if (common === q || scientific === q) score = 100
  else if (
    // First-token equality only — "lion" must not match "lion's ear"
    commonTokens[0] === q &&
    qTokens.length === 1 &&
    commonTokens.length === 1
  ) {
    score = 96
  } else {
    const allIn = qTokens.every((t) => commonSet.has(t))
    if (!allIn && scientific !== q && !scientific.startsWith(`${q} `)) return 0
    if (allIn && commonTokens.length === qTokens.length) score = 94
    else if (allIn) {
      const phrase = qTokens.join(' ')
      const extra = commonTokens.length - qTokens.length
      const contiguous = common.includes(phrase)
      score = contiguous ? 86 - Math.min(extra, 5) * 3 : 62 - extra * 5
      // Prefer names that end with the query ("european red fox"),
      // not names that merely contain it ("red fox sparrow", "lion's mane").
      if (contiguous && !common.endsWith(phrase)) score -= 40
    } else if (scientific === q || scientific.startsWith(`${q} `)) {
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
  const label = normalize(hit.label)
  const labelTokens = tokens(label)
  const qTokens = significantTokens(query)
  let score = 0

  if (label === q) score = 100
  else if (labelTokens.length === 1 && labelTokens[0] === q) score = 96
  else if (qTokens.every((t) => labelTokens.includes(t)) && label.endsWith(qTokens.join(' '))) {
    score = 88
  } else if (qTokens.every((t) => labelTokens.includes(t))) score = 72
  else return 0

  if (/\b(dog breed|cat breed|species of)\b/i.test(hit.description)) score += 8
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
    props: 'labels|descriptions|sitelinks|claims',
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
    hits.push({
      id: item.id,
      label: entity?.labels?.en?.value || item.label || query,
      description:
        entity?.descriptions?.en?.value || item.description || '',
      wikipediaTitle: entity?.sitelinks?.enwiki?.title ?? null,
      scientificName: typeof p225 === 'string' ? p225 : null,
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

      const original =
        item.original?.source ||
        item.srcset?.[item.srcset.length - 1]?.src ||
        item.thumbnail?.source
      const medium =
        item.thumbnail?.source ||
        item.srcset?.find((s) => s.scale === '1.5x')?.src ||
        original

      if (!original && !medium) continue
      // Skip diagrams, range maps, and status icons.
      const file = item.title || original || ''
      if (/\.(svg|gif)$/i.test(file)) continue
      if (/status_|iucn|range_map|cladogram|logo/i.test(file)) continue

      const absOriginal = toAbsoluteMediaUrl(original)
      const absMedium = toAbsoluteMediaUrl(medium) || absOriginal
      if (!absOriginal && !absMedium) continue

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
          url: absOriginal || absMedium!,
          mediumUrl: absMedium || absOriginal!,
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
    const res = await fetch(
      `${INAT}/observations?taxon_id=${taxonId}&photos=true&quality_grade=research&per_page=16&order_by=votes`,
    )
    if (!res.ok) return []
    const data = (await res.json()) as {
      results: Array<{ id: number; photos?: INatPhoto[] }>
    }

    const photos: PhotoResult[] = []
    const seen = new Set<string>()
    for (const obs of data.results) {
      for (const photo of obs.photos ?? []) {
        const converted = toINatPhoto(photo, photo.id ?? obs.id)
        if (!converted || seen.has(converted.url)) continue
        seen.add(converted.url)
        photos.push({
          kind: 'photo',
          id: `inat-photo-${converted.id}`,
          name: 'Field photograph',
          scientificName: 'iNaturalist',
          photo: converted,
          sourceUrl: `https://www.inaturalist.org/observations/${obs.id}`,
          license: 'iNaturalist',
          creator: null,
          entityId,
        })
      }
    }
    return photos
  } catch {
    return []
  }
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

  // Map scientific name → iNat taxon for linking Wikidata entities.
  const inatByScientific = new Map<string, INatTaxon>()
  for (const { taxon } of inatHits) {
    inatByScientific.set(normalize(taxon.name), taxon)
  }

  // Also resolve scientific names from Wikidata against iNat directly.
  await Promise.all(
    wikiHits.slice(0, 4).map(async (hit) => {
      if (!hit.scientificName || inatByScientific.has(normalize(hit.scientificName))) {
        return
      }
      try {
        const found = await searchINatTaxa(hit.scientificName)
        const exact = found.find(
          ({ taxon }) => normalize(taxon.name) === normalize(hit.scientificName!),
        )
        if (exact) inatByScientific.set(normalize(hit.scientificName), exact.taxon)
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

    const linkedInat = hit.scientificName
      ? inatByScientific.get(normalize(hit.scientificName))
      : undefined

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
      results.push({
        kind: 'species',
        id: `wd:${hit.id}`,
        name: hit.label,
        scientificName: hit.scientificName || hit.description,
        rank: /breed/i.test(hit.description) ? 'breed' : 'taxon',
        description: summary?.extract ?? hit.description,
        photo: media[0].photo,
        wikipediaTitle: hit.wikipediaTitle,
        inatId: prehistoric ? null : (linkedInat?.id ?? null),
        wikidataId: hit.id,
        observationsCount: linkedInat?.observations_count ?? 0,
      })
      continue
    }

    const key = normalize(hit.label)
    if (seenNames.has(key)) continue
    seenNames.add(key)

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
      inatId: prehistoric ? null : (linkedInat?.id ?? null),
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
  const params = new URLSearchParams({
    q: query,
    page_size: '20',
    category: 'photograph',
  })
  const res = await fetch(`https://api.openverse.org/v1/images/?${params}`)
  if (!res.ok) return []
  const data = (await res.json()) as {
    results?: Array<{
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
    }>
  }

  const scored: Array<{ result: PhotoResult; score: number }> = []
  for (const image of data.results ?? []) {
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
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '900',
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
    const absFull = toAbsoluteMediaUrl(info?.url || info?.thumburl)
    const absThumb = toAbsoluteMediaUrl(info?.thumburl) || absFull
    if (!absFull && !absThumb) continue
    if (
      !/\.(jpe?g|png|webp)/i.test(page.title) &&
      !/\.(jpe?g|png|webp)/i.test(absFull || absThumb || '')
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
          url: absFull || absThumb!,
          mediumUrl: absFull || absThumb!,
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

  const merged = [...openverse, ...commons].sort((a, b) => b.score - a.score)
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

    const merged: PhotoResult[] = []
    const seen = new Set<string>()
    for (const photo of [...life, ...wiki]) {
      const key = photo.photo.url.split('?')[0]
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(photo)
    }

    const ranked = rankPrehistoricPhotos(merged)
    if (ranked.length > 0) return ranked

    // Last resort: unfiltered wiki media (may include fossils) rather than empty.
    if (entity.wikipediaTitle) {
      return wikiMediaPhotos(entity.wikipediaTitle, entity.id)
    }
    return []
  }

  const buckets = await Promise.all([
    entity.wikipediaTitle
      ? wikiMediaPhotos(entity.wikipediaTitle, entity.id)
      : Promise.resolve([] as PhotoResult[]),
    entity.inatId != null
      ? inatObservationPhotos(entity.inatId, entity.id)
      : Promise.resolve([] as PhotoResult[]),
  ])

  const merged: PhotoResult[] = []
  const seen = new Set<string>()
  for (const photo of [...buckets[0], ...buckets[1]]) {
    const key = photo.photo.url.split('?')[0]
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(photo)
  }

  if (entity.photo && !seen.has(entity.photo.url.split('?')[0])) {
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
    photos: photos.slice(0, 24),
  }
}

export async function getAnimalDetail(id: string): Promise<AnimalDetail> {
  if (id.startsWith('inat:')) {
    const taxonId = Number(id.slice(5))
    const [taxonRes, obsRes] = await Promise.all([
      fetch(`${INAT}/taxa/${taxonId}`),
      fetch(
        `${INAT}/observations?taxon_id=${taxonId}&photos=true&quality_grade=research&per_page=16&order_by=votes`,
      ),
    ])
    if (!taxonRes.ok) throw new Error('Unable to load this animal.')
    const taxonData = (await taxonRes.json()) as { results: INatTaxon[] }
    const taxon = taxonData.results[0]
    if (!taxon) throw new Error('Animal not found.')

    const photos: AnimalPhoto[] = []
    const seen = new Set<string>()
    const push = (photo: AnimalPhoto | null) => {
      if (!photo || seen.has(photo.url)) return
      seen.add(photo.url)
      photos.push(photo)
    }

    push(taxon.default_photo ? toINatPhoto(taxon.default_photo, taxon.id) : null)
    for (const entry of taxon.taxon_photos ?? []) {
      push(toINatPhoto(entry.photo, entry.photo.id ?? photos.length))
    }
    if (obsRes.ok) {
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

export const SUGGESTED_ANIMALS = [
  'pomeranian',
  'red fox',
  'lion running',
  'eagle flying',
  'humpback whale',
  'snow leopard',
] as const
