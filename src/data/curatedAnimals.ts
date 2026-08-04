export type CuratedAnimal = {
  id: string
  label: string
  query: string
  /** Inline SVG path(s) for a simple silhouette icon */
  icon: string
  viewBox?: string
}

/**
 * Hand-picked animals for one-tap search.
 * Icons are minimal silhouettes — no emoji, no external assets.
 */
export const CURATED_ANIMALS: CuratedAnimal[] = [
  {
    id: 'red-fox',
    label: 'Red fox',
    query: 'red fox',
    icon: 'M32 14c-2 0-4 2-5 5-7 1-13 7-15 14-1 3 0 7 2 9 1 1 1 3 0 5-2 3 0 7 3 8h6v5h8v-5h4v5h8v-5h4c4-1 6-5 4-8-1-2-1-4 0-5 2-2 3-6 2-9-2-7-8-13-15-14-1-3-3-5-5-5zm-7 18a2.5 2.5 0 1 1 0.01 0zm14 0a2.5 2.5 0 1 1 0.01 0z',
  },
  {
    id: 'lion',
    label: 'Lion',
    query: 'lion',
    icon: 'M32 8c-9 0-16 5-20 12-2 4-1 9 2 12v4c-3 3-3 9 1 12 3 2 7 2 10 0v4h14v-4c3 2 7 2 10 0 4-3 4-9 1-12v-4c3-3 4-8 2-12C48 13 41 8 32 8zm-7 18a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm14 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm-11 11c2 3 8 3 10 0',
  },
  {
    id: 'eagle',
    label: 'Eagle',
    query: 'bald eagle',
    icon: 'M32 10c-1 5-1 9 1 13L18 30C12 33 6 31 2 28c7 8 16 13 28 13v15l2 4 2-4V41c12 0 21-5 28-13-4 3-10 5-16 2L31 23c2-4 2-8 1-13z',
  },
  {
    id: 'whale',
    label: 'Whale',
    query: 'humpback whale',
    icon: 'M4 34c5-12 20-18 36-15 6 1 12 5 16 10l6-8v14l-8 2c-1 5-7 10-16 10H26C14 47 6 41 4 34zm24 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'snow-leopard',
    label: 'Snow leopard',
    query: 'snow leopard',
    icon: 'M14 36c0-11 8-18 17-20 2-5 7-10 13-8 3 1 5 5 5 9 7 3 11 10 11 17 0 7-5 12-12 14v6H36v-4h-6v4h-8v-6c-6-1-12-6-12-12zm12-10a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm14 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'wolf',
    label: 'Wolf',
    query: 'gray wolf',
    icon: 'M10 26l8-14 5 5 9-9 9 9 5-5 8 14-3 5c0 11-9 20-20 20S13 42 13 31l-3-5zm16 6a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm14 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'owl',
    label: 'Owl',
    query: 'barn owl',
    icon: 'M32 6C18 6 10 18 10 32v16c0 7 10 12 22 12s22-5 22-12V32C54 18 46 6 32 6zm-8 22a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm16 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-12 12c2 3 8 3 10 0',
  },
  {
    id: 'elephant',
    label: 'Elephant',
    query: 'african elephant',
    icon: 'M10 30c0-11 11-18 22-18h6c9 0 15 6 17 13h3c4 0 6 4 6 7s-2 6-6 6h-2v8c0 2-2 3-4 3s-4-1-4-3v-4H30v8c0 2-2 3-4 3s-4-1-4-3v-8c-7 0-12-5-12-11zm16-2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'tiger',
    label: 'Tiger',
    query: 'tiger',
    icon: 'M12 34c0-12 9-20 20-20 3-6 10-10 16-7l1 7c6 3 9 9 9 16 0 8-5 14-13 16v6H26v-6c-8-1-14-6-14-12zm8-6v10m7-12v12m7-12v12m-16 8h18m-22-16a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm24 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'dolphin',
    label: 'Dolphin',
    query: 'bottlenose dolphin',
    icon: 'M6 36c10-16 28-22 44-14 3-6 9-9 14-7-3 7-8 11-14 13 1 6-2 13-10 17-7 3-15 1-22-4-2 5-7 9-14 9 3-7 5-13 5-17H6zm30-4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'panda',
    label: 'Panda',
    query: 'giant panda',
    icon: 'M16 16c-5-5-12-2-13 5 0 5 4 8 9 8 2-5 3-9 4-13zm45 5c-1-7-8-10-13-5 1 4 2 8 4 13 5 0 9-3 9-8zM32 14c-13 0-22 11-22 23 0 12 9 21 22 21s22-9 22-21c0-12-9-23-22-23zm-8 18a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm16 0a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm-8 12c2 3 8 3 10 0',
  },
  {
    id: 'penguin',
    label: 'Penguin',
    query: 'emperor penguin',
    icon: 'M32 4c-12 0-20 14-20 30 0 11 5 20 12 24l-5 4h10l3-3h4l3 3h10l-5-4c7-4 12-13 12-24C52 18 44 4 32 4zm-7 24a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm14 0a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
  },
  {
    id: 'deer',
    label: 'Deer',
    query: 'red deer',
    icon: 'M14 6l5 12 4-7 4 10M50 6l-5 12-4-7-4 10M22 28c0-8 4-14 10-14s10 6 10 14c6 2 12 8 12 16 0 5-3 9-8 11v7h-8v-5h-4v5h-8v-7c-5-2-8-6-8-11 0-8 6-14 12-16zm6 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm12 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'bear',
    label: 'Bear',
    query: 'brown bear',
    icon: 'M14 18c-5-3-10 2-8 7 4 3 9 2 11-1-2-2-2-4-3-6zm44 0c-1 2-1 4-3 6 2 3 7 4 11 1 2-5-3-10-8-7zM32 12c-15 0-26 11-26 26 0 13 11 22 26 22s26-9 26-22c0-15-11-26-26-26zm-8 20a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm16 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-8 10c2 3 8 3 10 0',
  },
  {
    id: 'shark',
    label: 'Shark',
    query: 'great white shark',
    icon: 'M2 34c12-10 26-14 40-8 4-10 14-12 20-6-5 4-7 9-6 14 1 2 2 4 4 6l-10 2c-2 5-10 8-20 8H22L4 56l6-12C6 42 2 38 2 34zm28 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'kingfisher',
    label: 'Kingfisher',
    query: 'kingfisher',
    icon: 'M6 30c10-5 16-2 20 3 2-9 10-16 20-16 5 0 7 5 4 9l14 5c1 7-4 13-13 14l-1 13h-7l2-11c-9-1-16-6-20-13-5 3-12 3-19 0 5-1 7-3 7-4z',
  },
]
