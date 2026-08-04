import type { PhotoResult } from '../types'

/** Extinct / prehistoric taxa whose Wikipedia pages are dominated by fossils. */
const PREHISTORIC_ENTITY =
  /dinosaur|dinosaurs|theropod|sauropod|ceratops|ornithisch|stegosaur|ankylosaur|hadrosaur|pterosaur|mosasaur|plesiosaur|ichthyosaur|extinct genus|extinct species|fossil taxa|prehistoric|saurus\b/i

/** Filenames/captions that depict bones, mounts, or specimens — not living animals. */
const FOSSIL_MEDIA =
  /\b(skeleton|skeletal|skull|fossil|holotype|paratype|type specimen|bone|bones|cast|mount|mounted|vertebra|specimen|mandible|maxilla|jaw|tooth|teeth|dental|femur|tibia|pelvis|excavation|quarry|osteolog|dermal|skin impression|patholog|arm of|pelvis)\b/i

/** Filenames/captions that depict life restorations / living reconstructions. */
const LIFE_MEDIA =
  /\b(life[_\s-]?reconstr|life[_\s-]?restor|life reconstruction|life restoration|_td\.|\/td\.png|in life|flesh|feathered|living animal|artist(?:'|’)s impression)\b/i

export function isPrehistoricText(
  ...parts: Array<string | null | undefined>
): boolean {
  return PREHISTORIC_ENTITY.test(parts.filter(Boolean).join(' '))
}

function photoText(photo: PhotoResult): string {
  return `${photo.name} ${photo.photo.caption ?? ''} ${photo.sourceUrl}`
}

/** Higher = better life depiction; strongly negative = bones/fossils. */
export function scoreLifeDepiction(text: string): number {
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

export function rankPrehistoricPhotos(photos: PhotoResult[]): PhotoResult[] {
  return [...photos]
    .map((photo) => ({ photo, score: scoreLifeDepiction(photoText(photo)) }))
    .filter((row) => row.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.photo)
}
