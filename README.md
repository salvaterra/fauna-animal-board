# Anthony’s Zoo

An AAC-style **animal picture board** inspired by communication apps like Proloquo2Go. Tap a picture to hear the animal’s name and see photographs.

Built for clear, predictable interaction: large yellow noun buttons, a message window, category folders, and spoken feedback.

## Features

- Picture vocabulary board with 100+ animals (farm, mammals, birds, ocean, wild, bugs)
- Tap-to-speak with device text-to-speech
- Message bar with Speak / Clear / Voice controls
- Animal entity search via Wikidata + iNaturalist
- Photographs from the matched animal’s Wikipedia / iNaturalist pages
- Lexend typeface, calm light board, large touch targets
- Respects `prefers-reduced-motion`

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Scripts

| Command           | Description                    |
| ----------------- | ------------------------------ |
| `npm run dev`     | Start the development server   |
| `npm run build`   | Typecheck and production build |
| `npm run preview` | Preview the production build   |
| `npm run lint`    | Lint with oxlint               |

## How it works

1. **Choose** — tap a yellow picture button (or type a name).
2. **Speak** — Anthony’s Zoo says the word aloud.
3. **See** — photos load for that animal entity only (not random keyword image search).

No API keys required.

## Stack

- Vite + React + TypeScript
- Wikidata, Wikipedia, and iNaturalist public APIs
- Web Speech API for voice
