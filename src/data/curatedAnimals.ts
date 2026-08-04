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
      'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/YellowLabradorLooking_new.jpg/320px-YellowLabradorLooking_new.jpg',
  },
  {
    id: 'cat',
    label: 'Cat',
    speak: 'Cat',
    query: 'cat',
    category: 'mammals',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Cat03.jpg/320px-Cat03.jpg',
  },
  {
    id: 'red-fox',
    label: 'Fox',
    speak: 'Fox',
    query: 'red fox',
    category: 'mammals',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/Fox_-_British_Wildlife_Centre_%2817429406401%29.jpg/320px-Fox_-_British_Wildlife_Centre_%2817429406401%29.jpg',
  },
  {
    id: 'lion',
    label: 'Lion',
    speak: 'Lion',
    query: 'lion',
    category: 'wild',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/7/73/Lion_waiting_in_Namibia.jpg/320px-Lion_waiting_in_Namibia.jpg',
  },
  {
    id: 'tiger',
    label: 'Tiger',
    speak: 'Tiger',
    query: 'tiger',
    category: 'wild',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/5/56/Tiger.50.jpg/320px-Tiger.50.jpg',
  },
  {
    id: 'elephant',
    label: 'Elephant',
    speak: 'Elephant',
    query: 'african elephant',
    category: 'wild',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/3/37/African_Bush_Elephant.jpg/320px-African_Bush_Elephant.jpg',
  },
  {
    id: 'bear',
    label: 'Bear',
    speak: 'Bear',
    query: 'brown bear',
    category: 'wild',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/7/71/2010-kodiak-bear-1.jpg/320px-2010-kodiak-bear-1.jpg',
  },
  {
    id: 'wolf',
    label: 'Wolf',
    speak: 'Wolf',
    query: 'gray wolf',
    category: 'mammals',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/Eurasian_wolf_2.jpg/320px-Eurasian_wolf_2.jpg',
  },
  {
    id: 'panda',
    label: 'Panda',
    speak: 'Panda',
    query: 'giant panda',
    category: 'mammals',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Grosser_Panda.JPG/320px-Grosser_Panda.JPG',
  },
  {
    id: 'deer',
    label: 'Deer',
    speak: 'Deer',
    query: 'red deer',
    category: 'mammals',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Red_Deer.jpg/320px-Red_Deer.jpg',
  },
  {
    id: 'horse',
    label: 'Horse',
    speak: 'Horse',
    query: 'horse',
    category: 'mammals',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Nokota_Horses_cropped.jpg/320px-Nokota_Horses_cropped.jpg',
  },
  {
    id: 'rabbit',
    label: 'Rabbit',
    speak: 'Rabbit',
    query: 'european rabbit',
    category: 'mammals',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Oryctolagus_cuniculus_rc.jpg/320px-Oryctolagus_cuniculus_rc.jpg',
  },
  {
    id: 'eagle',
    label: 'Eagle',
    speak: 'Eagle',
    query: 'bald eagle',
    category: 'birds',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/About_to_Launch_%2826075294774%29.jpg/320px-About_to_Launch_%2826075294774%29.jpg',
  },
  {
    id: 'owl',
    label: 'Owl',
    speak: 'Owl',
    query: 'barn owl',
    category: 'birds',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/7/78/Tyto_alba_-British_Wildlife_Centre%2C_Surrey%2C_England-8a_%281%29.jpg/320px-Tyto_alba_-British_Wildlife_Centre%2C_Surrey%2C_England-8a_%281%29.jpg',
  },
  {
    id: 'penguin',
    label: 'Penguin',
    speak: 'Penguin',
    query: 'emperor penguin',
    category: 'birds',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/07/Emperor_Penguin_Manchot_empereur.jpg/320px-Emperor_Penguin_Manchot_empereur.jpg',
  },
  {
    id: 'duck',
    label: 'Duck',
    speak: 'Duck',
    query: 'mallard',
    category: 'birds',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bf/Anas_platyrhynchos_male_female_quadrat.jpg/320px-Anas_platyrhynchos_male_female_quadrat.jpg',
  },
  {
    id: 'whale',
    label: 'Whale',
    speak: 'Whale',
    query: 'humpback whale',
    category: 'ocean',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/6/61/Humpback_Whale_underwater_shot.jpg/320px-Humpback_Whale_underwater_shot.jpg',
  },
  {
    id: 'dolphin',
    label: 'Dolphin',
    speak: 'Dolphin',
    query: 'bottlenose dolphin',
    category: 'ocean',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/Tursiops_truncatus_01.jpg/320px-Tursiops_truncatus_01.jpg',
  },
  {
    id: 'shark',
    label: 'Shark',
    speak: 'Shark',
    query: 'great white shark',
    category: 'ocean',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/5/56/White_shark.jpg/320px-White_shark.jpg',
  },
  {
    id: 'fish',
    label: 'Fish',
    speak: 'Fish',
    query: 'clownfish',
    category: 'ocean',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Amphiprion_ocellaris_%28Clown_anemonefish%29_at_Shark_Reef_Aquarium.jpg/320px-Amphiprion_ocellaris_%28Clown_anemonefish%29_at_Shark_Reef_Aquarium.jpg',
  },
]

export const CATEGORIES: Array<{ id: AnimalCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'mammals', label: 'Mammals' },
  { id: 'birds', label: 'Birds' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'wild', label: 'Wild' },
]
