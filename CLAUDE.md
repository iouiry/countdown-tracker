# Countdown Tracker

A personal web app for tracking release-date countdowns for upcoming **movies**, **TV shows** (new seasons / next episodes) and **video games**. Search for a title, add it to a watchlist, and see live countdowns to its release.

Single user, runs locally on Windows (`http://localhost:3000`). No login and no cloud deployment unless the user asks for one.

## Core features (v1)

1. **Search** across movies, TV and games from one search bar. Results show poster, title, type badge and release date or status.
2. **Watchlist**: add or remove titles. Each card shows:
   - poster / cover art
   - a live countdown (`Xd Xh Xm Xs`) to release, ticking every second
   - the exact release date in the user's local timezone
   - the type (Movie / TV / Game) and the relevant detail: theatrical vs digital for movies, `S02E01` for TV, platforms for games
3. **Imprecise dates**: when a source only gives a month, quarter, year or "TBA", show that label (e.g. "Q3 2027", "2027", "TBA") instead of a fake countdown. Never invent a precise date.
4. **Released state**: once a date passes, show "Out now" (or "Aired"). Released items move to a "Released" section and stay until removed.
5. **Sorting and filtering**: soonest first by default; filter by type; "This week" / "This month" quick filters.
6. **Discover tab**: upcoming movies, popular upcoming games and returning TV shows, pulled from the APIs, each with an "Add" button.
7. **Auto-refresh**: release dates change. Re-fetch details for watchlist items at most once every 12h (on app load or on demand), and highlight items whose date changed since the last check.

Later ideas (not v1): browser notifications N days before release, .ics calendar export, notes and custom tags, manual entries for things the APIs don't cover.

## Data sources

All third-party API calls go through the **server**. API keys must never reach the browser.

| Content | Source | Auth | Notes |
|---|---|---|---|
| Movies | TMDB API v3 | API Read Access Token (Bearer), `TMDB_TOKEN` | Use `/movie/{id}/release_dates` for per-region dates. Release types: 1 Premiere, 2 Limited theatrical, 3 Theatrical, 4 Digital, 5 Physical, 6 TV. Prefer type 3 for the user's region, then fall back to the `release_date` field. |
| TV shows | TMDB API v3 | same token | `/tv/{id}` gives `next_episode_to_air`, `status` and `in_production`; `/tv/{id}/season/{n}` gives episode air dates. Countdown target = the next episode or season premiere. |
| Games | RAWG API (`https://api.rawg.io/api`) | `RAWG_API_KEY`, sent as the `?key=` query param | `/games?search=&search_precise=true` for search, `/games/{id}` for details, `/games?dates=today,+1y&ordering=-added` for Discover. Only `released` (a date) + `tba` (bool) + per-platform `platforms[].released_at`, so no month/quarter precision. Free tier: personal use, 20,000 requests/month. |

- TMDB images: `https://image.tmdb.org/t/p/w342{poster_path}`. RAWG has only landscape `background_image`; `rawgPoster()` rewrites it to the CDN crop URL `/media/crop/600/400/…` (undocumented, so `Poster` falls back to the original URL on error).
- **Attribution required**: the footer shows "This product uses the TMDB API but is not endorsed or certified by TMDB" and an active link crediting RAWG as the source of game data and images (RAWG's terms require the link on every page that shows its data). TODO: add the official TMDB logo next to the TMDB notice.
- Region for release dates comes from `RELEASE_REGION` (ISO 3166-1 code, e.g. `US`). Timezone = the browser's local timezone.
- Before writing integration code, check the current API docs. Do not rely on memory for endpoint shapes; verify them against a real response.

## Tech stack

- **Next.js 16 (App Router) + TypeScript + React 19**, one project for frontend and server (route handlers proxy the APIs).
  - **This Next.js is newer than most training data.** Read `AGENTS.md` and the bundled docs in `node_modules/next/dist/docs/` before using an unfamiliar API.
  - `cacheComponents` is on. GET route handlers that read env/files must call `await connection()` (from `next/server`), or they get prerendered at build time. Route `params` is a Promise.
  - Pages are thin server components that render client components. Client code gets the current time only through `useNow()`, which returns `null` during prerender, so time-dependent output is never baked into HTML.
- **Tailwind CSS v4** with design tokens in `app/globals.css` (`@theme`). Gradients use `bg-linear-*`, not `bg-gradient-*`.
- **Design system "Signal"** (broadcast / mission-control), built only from the user's palette: Cyan Pulse `#00D1B2` (`pulse`: live signal, countdown digits, active states, glow), Midnight Grid `#001F3F` (`midnight`/`abyss`: base), Pure Signal `#FFFFFF` (`signal`: text), Carbon Core `#2E2E2E` (`carbon`/`panel`: surfaces). Fonts: Martian Mono (display + numerals, uses the `wdth` axis via `font-stretch`) and Schibsted Grotesk (body). Fixed `.atmosphere` layer in the layout (aurora streak, faint grid, bokeh, grain). Keep `body` without a background or it hides that layer. Frontend work follows the project skill in `.claude/skills/frontend-design`.
- **Persistence**: `data/watchlist.json`, read and written only through `lib/server/storage.ts` (serialized writes) so it can later be swapped for SQLite. `data/` is gitignored. A file that can't be parsed throws; it is never overwritten.
- **Caching**: in-memory TTL cache in `lib/server/cache.ts` (12h details, 1h search, 6h discover). `fresh=true` bypasses it on refresh.
- **Testing**: Vitest (`tests/`), with the timezone pinned to America/New_York so DST cases are deterministic. `server-only` is stubbed in `vitest.config.ts`.
- Node 24 / npm on Windows. Use npm, not yarn or pnpm.

## Project layout

```
app/
  layout.tsx, globals.css    # shell, fonts (Big Shoulders + Instrument Sans), tokens, TMDB attribution
  page.tsx                   # Watchlist (home) -> components/Watchlist
  discover/page.tsx          # Discover -> components/Discover
  api/status/route.ts        # GET: which keys are configured (booleans only)
  api/search/route.ts        # GET ?q=&type=all|movie|tv|game; partial results + per-source errors
  api/discover/route.ts      # GET ?type=movie|tv|game
  api/watchlist/route.ts     # GET / POST {type, sourceId} / DELETE ?key=
  api/refresh/route.ts       # POST {force?}: re-fetch items older than 12h
components/                  # client components; useNow.ts = shared 1s ticker
lib/
  types.ts                   # ReleaseItem, SearchResult, ...
  dates.ts                   # ALL date/countdown/precision logic (pure, tested)
  tmdb-normalize.ts          # TMDB JSON -> ReleaseItem (pure, tested)
  rawg-normalize.ts          # RAWG JSON -> ReleaseItem (pure, tested)
  api-client.ts              # browser -> /api/* helpers
  server/                    # server-only: env, errors, cache, storage, tmdb, rawg, items (refresh/merge)
tests/                       # vitest
data/watchlist.json          # gitignored
.env.local                   # gitignored: API keys (template: .env.example)
```

## Shared data model

Every source is normalized into one shape (`lib/types.ts`) before it reaches the UI. Dates are **calendar dates, not instants**. The server doesn't know the viewer's timezone, so the browser turns `releaseDate` into local midnight.

```ts
type DatePrecision = "day" | "month" | "quarter" | "year" | "tba";

interface ReleaseItem {
  key: string;                 // `${type}:${source}:${id}`, e.g. "game:rawg:3498"
  type: "movie" | "tv" | "game";
  source: "tmdb" | "rawg";
  sourceId: string;
  title: string;
  posterUrl: string | null;
  releaseDate: string | null;  // "YYYY-MM-DD"; first day of the period for month/quarter/year; null = TBA
  precision: DatePrecision;
  releaseLabel: string;        // "In theaters (US)", "Season 3 premiere", "PS5, PC"
  status: "upcoming" | "released" | "tba";
  addedAt: string;
  lastCheckedAt: string;
  previousReleaseDate?: string | null; // set by refresh when the date moved (shown for 14 days)
  previousPrecision?: DatePrecision;
  dateChangedAt?: string;
}
```

Selection rules (see the tests for the exact cases):
- **Movies**: wide theatrical (type 3) for `RELEASE_REGION`, else limited (2). Once theatrical has passed and digital (4) is still ahead, track digital. Else the primary `release_date`.
- **TV**: `next_episode_to_air`, else a future `first_air_date`, else Ended/Canceled = released, else TBA.
- **Games (RAWG)**: `tba: true` means no date (even if a placeholder `released` exists). Otherwise the earliest upcoming per-platform `released_at`, else the game's `released`. The label lists the platforms sharing that date (short names like PS5, Switch).

## Environment variables (`.env.local`)

```
TMDB_TOKEN=            # TMDB "API Read Access Token" (v4 auth bearer, used for v3 endpoints)
RAWG_API_KEY=          # from rawg.io/apidocs ("Get API key")
RELEASE_REGION=US
```

`.env.local` exists with empty values; `.env.example` is the committed template. Never commit `.env.local`, and never print key values in logs or chat.

## Commands

```
npm install
npm run dev        # http://localhost:3000
npm test           # vitest (39 tests)
npm run lint
npm run build
```

## Conventions and rules

- Countdown math lives only in `lib/dates.ts` and is unit-tested, including precision fallbacks, past dates, DST boundaries and the 0-second edge.
- Date-only releases (no time) count down to **00:00 local time** on that day.
- The UI never shows a precise countdown for a non-exact date.
- Handle API failures gracefully: show cached data with a "couldn't refresh" note instead of a broken page.
- Only `lib/server/*` calls TMDB/RAWG. Client components call `/api/*` only, via `lib/api-client.ts`.
- Keep normalizers pure (no fetch, no `Date.now()`: pass `today`/`now` in) so they stay testable.
- Keep components small; client components only where interactivity is needed.
- There is one accent color. Media types are distinguished by glyph (`TypeIcon`), not by color. Errors use `--danger`.
- Motion: one load sequence only (`.acquire` on hero digits, `.rise` staggered via `--i` on rows/tiles) plus the header beacon; all disabled under `prefers-reduced-motion`.
- The hero readout is sized in container units (`@container` + `cqw`) so a 3-digit day count always fits. Don't size it with `vw`.
- Before saying a feature works, run the tests and open the app in the browser to check it.
