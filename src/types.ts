export type AnimalPhoto = {
  id: number
  url: string
  mediumUrl: string
  attribution: string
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
