# Countdowns

Live release countdowns for the movies, TV shows and games you're waiting for. Search for a title, add it to your watchlist and watch the countdown tick down to release day. It runs locally at http://localhost:3000.

- One search across movies, TV and games
- Live `Xd Xh Xm Xs` countdowns to local midnight on release day
- Honest dates: "Q3 2027" or "TBA" when that's all that's known, never a made-up countdown
- Movie dates for your country: pick it from the "Dates for" menu (US, Morocco, France…)
- Discover tab with upcoming movies, returning shows and anticipated games
- Release dates re-checked every 12 hours, with changed dates highlighted

## Requirements

- [Node.js](https://nodejs.org) 20.9 or newer (developed on Node 24)
- Free API keys from TMDB and RAWG (see below)

## Setup

1. Clone the repo and install dependencies:

   ```
   git clone <this repo's URL>
   cd <the cloned folder>
   npm install
   ```

2. Copy the key template to `.env.local`:

   ```
   cp .env.example .env.local
   ```

   On Windows PowerShell: `Copy-Item .env.example .env.local`

3. Fill in your own keys in `.env.local`:
   - `TMDB_TOKEN` (movies and TV): create an account on [themoviedb.org](https://www.themoviedb.org), then go to Settings → API and copy the **API Read Access Token**.
   - `RAWG_API_KEY` (games): [rawg.io/apidocs](https://rawg.io/apidocs) → **Get API key**. The free tier is for personal use.
   - `IGDB_CLIENT_ID` / `IGDB_CLIENT_SECRET` (optional, game box art): register an app at [dev.twitch.tv/console](https://dev.twitch.tv/console) (Client Type: Confidential). Without these, games show wide screenshots instead of covers.
   - `RELEASE_REGION`: the default country for movie release dates (US, GB, FR…). You can switch it any time from the "Dates for" menu in the app.

   `.env.local` is gitignored. Never commit it or share your keys.

4. Start the app:

   ```
   npm run dev
   ```

   Then open http://localhost:3000. Without keys the app still opens, and it tells you which ones are missing.

## Scripts

- `npm run dev`: start the app.
- `npm test`: unit tests for date math and API normalization.
- `npm run lint`, `npm run build`.

Your watchlist and chosen country are saved locally in `data/` (gitignored), so every copy of the app has its own list.

TMDB doesn't list local dates for every country. When your country has none for a movie, the app shows the US date and says so ("In theaters (US) · no MA date yet") rather than guessing.

## Credits

Movie and TV data from [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB. Game data and images from [RAWG](https://rawg.io). Game cover art from [IGDB](https://www.igdb.com).

## License

[MIT](LICENSE)
