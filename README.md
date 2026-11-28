# Countdowns

Live release countdowns for the movies, TV shows and games you're waiting for. It runs locally at http://localhost:3000.

## Setup

1. Open `.env.local` (template: `.env.example`) and fill in:
   - `TMDB_TOKEN`: themoviedb.org, then Settings → API → **API Read Access Token**.
   - `RAWG_API_KEY`: rawg.io/apidocs → **Get API key** (free for personal use).
   - `RELEASE_REGION`: your country code (US, GB, FR…).
2. Install and run:

```
npm install
npm run dev
```

## Scripts

- `npm run dev`: start the app.
- `npm test`: unit tests for date math and API normalization.
- `npm run lint`, `npm run build`.

Your watchlist is saved in `data/watchlist.json`.

Movie and TV data from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Game data and images from [RAWG](https://rawg.io).
