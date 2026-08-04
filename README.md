# Fauna — Animal Search

Search animals by common or scientific name and browse real photographs from [iNaturalist](https://www.inaturalist.org/), with optional Wikipedia summaries.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Scripts

| Command        | Description              |
| -------------- | ------------------------ |
| `npm run dev`  | Start the development server |
| `npm run build`| Typecheck and production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Lint with oxlint         |

## How it works

- Search uses the public iNaturalist Taxa API (Animalia only).
- Selecting a result loads more research-grade observation photos and a Wikipedia extract when available.
- No API keys required.
