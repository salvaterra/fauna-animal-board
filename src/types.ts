export type AnimalPhoto = {
  id: number | string
  url: string
  mediumUrl: string
  attribution: string
  caption?: string | null
}

export type SpeciesResult = {
  kind: 'species'
  /** Stable id: `inat:42069` or `wd:Q39579` */
  id: string
  name: string
  scientificName: string
  rank: string
  description: string | null
  photo: AnimalPhoto
  wikipediaTitle: string | null
  inatId: number | null
  wikidataId: string | null
  observationsCount: number
}

export type PhotoResult = {
  kind: 'photo'
  id: string
  name: string
  scientificName: string
  photo: AnimalPhoto
  sourceUrl: string
  license: string
  creator: string | null
  /** Entity this photo belongs to, when known */
  entityId: string | null
}

export type SearchResult = SpeciesResult | PhotoResult

export type SearchMode = 'species' | 'scene'

export type SearchResponse = {
  mode: SearchMode
  query: string
  speciesQuery: string
  species: SpeciesResult[]
  photos: PhotoResult[]
}

export type AnimalDetail = {
  id: string
  name: string
  scientificName: string
  rank: string
  description: string | null
  wikipediaSummary: string | null
  wikipediaUrl: string | null
  photos: AnimalPhoto[]
  observationsCount: number
}

export type PhotoDetail = PhotoResult & {
  description: string | null
}
