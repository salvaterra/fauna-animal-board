export type AnimalCategory = 'all' | 'mammals' | 'birds' | 'ocean' | 'wild'

export type CuratedAnimal = {
  id: string
  label: string
  /** Short spoken phrase for AAC */
  speak: string
  query: string
  category: Exclude<AnimalCategory, 'all'>
  /** Clear photo symbol for the AAC button */
  image: string
}

/**
 * AAC-style picture vocabulary for animals.
 * Photos are stable Wikimedia Commons thumbnails.
 */
export const CURATED_ANIMALS: CuratedAnimal[] = [
  {
    id: 'dog',
    label: 'Dog',
    speak: 'Dog',
    query: 'dog',
    category: 'mammals',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/307568930/medium.jpg',
  },
  {
    id: 'cat',
    label: 'Cat',
    speak: 'Cat',
    query: 'cat',
    category: 'mammals',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/129658776/medium.jpg',
  },
  {
    id: 'red-fox',
    label: 'Fox',
    speak: 'Fox',
    query: 'red fox',
    category: 'mammals',
    image:
      'https://static.inaturalist.org/photos/265916780/medium.jpg',
  },
  {
    id: 'lion',
    label: 'Lion',
    speak: 'Lion',
    query: 'lion',
    category: 'wild',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/9225318/medium.jpg',
  },
  {
    id: 'tiger',
    label: 'Tiger',
    speak: 'Tiger',
    query: 'tiger',
    category: 'wild',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/13207883/medium.jpg',
  },
  {
    id: 'elephant',
    label: 'Elephant',
    speak: 'Elephant',
    query: 'african elephant',
    category: 'wild',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/93674728/medium.jpg',
  },
  {
    id: 'bear',
    label: 'Bear',
    speak: 'Bear',
    query: 'brown bear',
    category: 'wild',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/1491897/medium.jpg',
  },
  {
    id: 'wolf',
    label: 'Wolf',
    speak: 'Wolf',
    query: 'gray wolf',
    category: 'mammals',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/43410580/medium.jpg',
  },
  {
    id: 'panda',
    label: 'Panda',
    speak: 'Panda',
    query: 'giant panda',
    category: 'mammals',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/150277588/medium.jpg',
  },
  {
    id: 'deer',
    label: 'Deer',
    speak: 'Deer',
    query: 'red deer',
    category: 'mammals',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/25186445/medium.jpg',
  },
  {
    id: 'horse',
    label: 'Horse',
    speak: 'Horse',
    query: 'horse',
    category: 'mammals',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/23672580/medium.jpeg',
  },
  {
    id: 'rabbit',
    label: 'Rabbit',
    speak: 'Rabbit',
    query: 'european rabbit',
    category: 'mammals',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/520690657/medium.jpg',
  },
  {
    id: 'eagle',
    label: 'Eagle',
    speak: 'Eagle',
    query: 'bald eagle',
    category: 'birds',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/341016703/medium.jpeg',
  },
  {
    id: 'owl',
    label: 'Owl',
    speak: 'Owl',
    query: 'barn owl',
    category: 'birds',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/344982737/medium.jpeg',
  },
  {
    id: 'penguin',
    label: 'Penguin',
    speak: 'Penguin',
    query: 'emperor penguin',
    category: 'birds',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/7229/medium.jpg',
  },
  {
    id: 'duck',
    label: 'Duck',
    speak: 'Duck',
    query: 'mallard',
    category: 'birds',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/95268822/medium.jpg',
  },
  {
    id: 'whale',
    label: 'Whale',
    speak: 'Whale',
    query: 'humpback whale',
    category: 'ocean',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/255461843/medium.jpg',
  },
  {
    id: 'dolphin',
    label: 'Dolphin',
    speak: 'Dolphin',
    query: 'bottlenose dolphin',
    category: 'ocean',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/611231392/medium.jpg',
  },
  {
    id: 'shark',
    label: 'Shark',
    speak: 'Shark',
    query: 'great white shark',
    category: 'ocean',
    image:
      'https://static.inaturalist.org/photos/177202266/medium.jpeg',
  },
  {
    id: 'fish',
    label: 'Fish',
    speak: 'Fish',
    query: 'clownfish',
    category: 'ocean',
    image:
      'https://inaturalist-open-data.s3.amazonaws.com/photos/21653035/medium.jpeg',
  },
]

export const CATEGORIES: Array<{ id: AnimalCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'mammals', label: 'Mammals' },
  { id: 'birds', label: 'Birds' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'wild', label: 'Wild' },
]
