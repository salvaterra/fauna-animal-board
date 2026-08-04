export type AnimalPhoto = {
  id: number | string
  url: string
  mediumUrl: string
  attribution: string
}

export type SpeciesResult = {
  kind: 'species'
  id: number
  name: string
  scientificName: string
  rank: string
  photo: AnimalPhoto
  wikipediaUrl: string | null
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
}

export type SearchResult = SpeciesResult | PhotoResult

/** Species name lookup vs scene/action photograph lookup */
export type SearchMode = 'species' | 'scene'

export type SearchResponse = {
  mode: SearchMode
  query: string
  speciesQuery: string
  species: SpeciesResult[]
  photos: PhotoResult[]
}

export type Animal = {
  id: number
  name: string
  scientificName: string
  rank: string
  photo: AnimalPhoto | null
  wikipediaUrl: string | null
  observationsCount: number
}

export type AnimalDetail = Animal & {
  photos: AnimalPhoto[]
  wikipediaSummary: string | null
}

export type PhotoDetail = PhotoResult & {
  description: string | null
}
