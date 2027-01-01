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

Later ideas (not v1): browser notifications N days before release, .ics calendar export, manual entries for things the APIs don't cover.

## Data sources

All third-party API calls go through the **server**. API keys must never reach the browser.

| Content | Source | Auth | Notes |
|---|---|---|---|
| Movies | TMDB API v3 | API Read Access Token (Bearer), `TMDB_TOKEN` | Use `/movie/{id}/release_dates` for per-region dates. Release types: 1 Premiere, 2 Limited theatrical, 3 Theatrical, 4 Digital, 5 Physical, 6 TV. Prefer type 3 for the user's region, then fall back to the `release_date` field. |
| TV shows | TMDB API v3 | same token | `/tv/{id}` gives `next_episode_to_air`, `status` and `in_production`; `/tv/{id}/season/{n}` gives episode air dates. Countdown target = the next episode or season premiere. |
| Games | RAWG API (`https://api.rawg.io/api`) | `RAWG_API_KEY`, sent as the `?key=` query param | `/games?search=&search_precise=true` for search, `/games/{id}` for details, `/games?dates=today,+1y&ordering=-added` for Discover. Only `released` (a date) + `tba` (bool) + per-platform `platforms[].released_at`, so no month/quarter precision. Free tier: personal use, 20,000 requests/month. |
| Game box art | IGDB API v4 (`https://api.igdb.com/v4`) | Twitch app token from `IGDB_CLIENT_ID` + `IGDB_CLIENT_SECRET` (client-credentials grant, cached until expiry) | Optional, covers only (RAWG stays the source of dates). `lib/server/igdb.ts`: one batched `where slug = "a" \| slug = "b"` query per list, plus a `search "name"` fallback for single-game details. `pickIgdbMatch()` accepts only an exact slug or same name within a year, else the RAWG art stays. 4 req/s limit, so calls are queued 260ms apart. Covers cached 7 days (misses 24h). |

- TMDB images: `https://image.tmdb.org/t/p/w342{poster_path}`. IGDB covers: `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/{image_id}.jpg` (528×748). RAWG has only landscape `background_image` (used when IGDB has no match or no keys); `rawgPoster()` rewrites it to the CDN crop URL `/media/crop/600/400/…` (undocumented, so `Poster` falls back to the original URL on error).
- **Attribution required**: the footer shows "This product uses the TMDB API but is not endorsed or certified by TMDB" an active link crediting RAWG as the source of game data and images, and a link crediting IGDB for cover art (RAWG's terms require the link on every page that shows its data). TODO: add the official TMDB logo next to the TMDB notice.
- Region for movie release dates: picked in Settings ("Your country", `RegionPicker`), saved in `data/settings.json` via `lib/server/region.ts`; `RELEASE_REGION` (ISO 3166-1, e.g. `US`) is only the default. The list is `lib/regions.ts` (TMDB's countries minus historical codes). TMDB has few local dates for smaller markets (Morocco rarely has any, and `/discover/movie?region=MA` is empty), so a movie with no theatrical/digital date for the region uses the US date, labelled `In theaters (US) · no MA date yet` (shown in plain words by `plainLabel`); the primary `release_date` is the last resort (it can come from one bad country entry). Discover falls back to worldwide upcoming movies (`worldwide: true`) when the region has none. Discover movie dates are re-picked with the same rules as the watchlist (`getMovie` + `withPickedRelease`, so both pages show the same date); movies already out by that pick are left off. Discover's Order (Most popular / Soonest first / Furthest away first / By name, `lib/discover-sort.ts`) reorders the popular lists in the browser: the APIs' own date sorts return mostly obscure titles (zero-popularity TV, unknown films). A sort other than popular first loads popular pages up to `SORT_POOL` (60) titles. Timezone = the browser's local timezone.
- Before writing integration code, check the current API docs. Do not rely on memory for endpoint shapes; verify them against a real response.

## Tech stack

- **Next.js 16 (App Router) + TypeScript + React 19**, one project for frontend and server (route handlers proxy the APIs).
  - **This Next.js is newer than most training data.** Read `AGENTS.md` and the bundled docs in `node_modules/next/dist/docs/` before using an unfamiliar API.
  - `cacheComponents` is on. GET route handlers that read env/files must call `await connection()` (from `next/server`), or they get prerendered at build time. Route `params` is a Promise.
  - Pages are thin server components that render client components. Client code gets the current time only through `useNow()`, which returns `null` during prerender, so time-dependent output is never baked into HTML.
- **Tailwind CSS v4** with design tokens in `app/globals.css` (`@theme`). Gradients use `bg-linear-*`, not `bg-gradient-*`.
- **Design system "Opening Night"** (the countdown is the poster), built only from the user's palette: navy `#0F1432`, gold `#FFAA00`, red `#FF001E`, cool white `#F4F5FA`, deep red `#E0001B`. Tokens in `app/globals.css`, named by role: `paper` (ground), `ink` (type: white in dark, navy in light), `accent` (red: counts within a week, glyphs, errors, active month), `muted`/`faint`/`rule`, `raise` (fields, placeholders), `live`/`on-live` (the red hero and its type, same in both themes), `gold` (only progress and the pinned/lead title). Light overrides them under `:root[data-theme="light"]`. `THEME_SCRIPT` (`lib/theme.ts`) sets `data-theme` in `<head>` before paint from localStorage `theme`, else the system setting; `ThemePicker` (in Settings) switches and saves it. The same script sets `data-text` (`large` / `largest`, localStorage `text-size`), which raises the root font size: size things in rem so they follow. No JS = dark. Fonts: Archivo for display, its width axis doing the work (`.wordmark` expanded, `.headline` 86% sentence case, `.numerals`, `.day-count[data-digits]`: fewer digits = wider digits) and Albert Sans for body. Small radii, no all-caps labels. `.btn` (+ `-solid`/`-line`) sits in `@layer components` so utilities on a button win. Pages lay themselves out with `.wrap` (`<main>` has no padding, so the hero can be full width). Frontend work follows the `frontend-design` skill.
- **Previous designs are saved as git tags.** `design-opening-night` = Opening Night before the ease-of-use pass (icon buttons, header pickers); `design-guernsey-v3` = the club-colours "Guernsey" poster (gold type, chevrons, film-leader dial) before Opening Night; `design-premiere` = the light paper/ink/red "Premiere" design; `design-signal` = the dark cyan/midnight "Signal" design. To look at or restore one: `git checkout design-premiere -- app/globals.css app/layout.tsx components/`.
- **Persistence**: `data/watchlist.json`, read and written only through `lib/server/storage.ts` (serialized writes) so it can later be swapped for SQLite. `data/` is gitignored. A file that can't be parsed throws; it is never overwritten.
- **Caching**: in-memory TTL cache in `lib/server/cache.ts` (12h details, 1h search, 6h discover). `fresh=true` bypasses it on refresh.
- **Testing**: Vitest (`tests/`), with the timezone pinned to America/New_York so DST cases are deterministic. `server-only` is stubbed in `vitest.config.ts`.
- Node 24 / npm on Windows. Use npm, not yarn or pnpm.

## Project layout

```
app/
  manifest.ts, favicon.ico, icon.svg, apple-icon.png  # app icon (source: docs/app-icon.svg)
  layout.tsx, globals.css    # shell, fonts (Archivo + Albert Sans), tokens, TMDB/RAWG/IGDB attribution
  page.tsx                   # Watchlist (home) -> components/Watchlist
  discover/page.tsx          # Discover -> components/Discover
  api/status/route.ts        # GET: which keys are configured (booleans only)
  api/search/route.ts        # GET ?q=&type=all|movie|tv|game; partial results + per-source errors
  api/discover/route.ts      # GET ?type=movie|tv|game&page=N (Load more; movies also &worldwide=1 after page 1 said so)
  api/watchlist/route.ts     # GET / POST {type, sourceId} / DELETE ?key= / PATCH {key, tags} / PUT {key}: undo a removal
  api/refresh/route.ts       # POST {force?}: re-fetch items older than 12h
  api/region/route.ts        # POST {region}: save the country, re-pick movie dates
  api/pin/route.ts           # POST {key | null}: pin a title to the Next Up block (or unpin)
  api/details/route.ts       # GET ?key=&release=1: trailer, credits, where to watch / stores (any title); release = its watchlist date
components/                  # client components; useNow.ts = shared 1s ticker
lib/
  types.ts                   # ReleaseItem, SearchResult, ...
  dates.ts                   # ALL date/countdown/precision logic (pure, tested)
  tmdb-normalize.ts          # TMDB JSON -> ReleaseItem (pure, tested)
  rawg-normalize.ts          # RAWG JSON -> ReleaseItem (pure, tested)
  igdb-normalize.ts          # IGDB cover URL + match picking (pure, tested)
  mood.ts                    # genres/tags -> hero scene effect (pure, tested)
  discover-sort.ts           # Discover sort options (pure, tested)
  wording.ts                 # source labels -> plain words, applied on display (pure, tested)
  tags.ts                    # your tags: cleaning, tags in use (pure, tested)
  details-normalize.ts       # TMDB/RAWG -> ItemDetails for the details panel (pure, tested)
  theme.ts                   # light/dark: localStorage key + pre-paint script
  regions.ts                 # country list for the region picker + validation
  api-client.ts              # browser -> /api/* helpers
  server/                    # server-only: env, errors, cache, storage, region, tmdb, rawg, igdb, items (refresh/merge)
tests/                       # vitest
data/watchlist.json          # gitignored (also data/settings.json: chosen region, pinned key)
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
  region?: string;             // movies: the country the date was picked for
  backdropUrl?: string | null; // wide art for the hero scene (TMDB w1280 backdrop / RAWG background_image)
  mood?: Mood;                 // hero scene effect; missing = saved before it existed, refresh backfills it (needsScene)
  tags?: string[];             // your tags (max 8, 24 chars each); refresh keeps them (mergeRefreshed)
  addedAt: string;
  lastCheckedAt: string;
  previousReleaseDate?: string | null; // set by refresh when the date moved (shown for 14 days)
  previousPrecision?: DatePrecision;
  dateChangedAt?: string;
}
```

Selection rules (see the tests for the exact cases):
- **Movies**: wide theatrical (type 3) for the chosen region, else limited (2). Once theatrical has passed and digital (4) is still ahead, track digital. Else the same pick for the US (labelled as a stand-in), else the primary `release_date`. Changing region re-picks saved movies (`needsRegion`), from cache when possible, and is never recorded as a "date moved".
- **TV**: `next_episode_to_air`, else a future `first_air_date`, else Ended/Canceled = released, else TBA.
- **Games (RAWG)**: `tba: true` means no date (even if a placeholder `released` exists). Otherwise the earliest upcoming per-platform `released_at`, else the game's `released`. The label lists the platforms sharing that date (short names like PS5, Switch).

## Environment variables (`.env.local`)

```
TMDB_TOKEN=            # TMDB "API Read Access Token" (v4 auth bearer, used for v3 endpoints)
RAWG_API_KEY=          # from rawg.io/apidocs ("Get API key")
IGDB_CLIENT_ID=        # optional, game covers: Twitch dev console app (Confidential)
IGDB_CLIENT_SECRET=
RELEASE_REGION=US      # default country until one is picked in the app
```

`.env.local` exists with empty values; `.env.example` is the committed template. Never commit `.env.local`, and never print key values in logs or chat.

## Commands

```
npm install
npm run dev        # http://localhost:3000
npm test           # vitest (124 tests)
npm run lint
npm run build
```

**Installed app (Windows)**: `scripts/install-shortcuts.ps1` adds Desktop + Start menu shortcuts (`-Uninstall` removes them) that run `scripts/start-app.ps1`. The launcher rebuilds when any file in app/components/lib/public (or package.json, next.config.ts) is newer than `.next/BUILD_ID`, runs `next start -p 3210` hidden (pid in `data/app-server.pid`, logs in `data/app-server.log`), restarts it after a rebuild, and opens a Chrome (else Edge) `--app` window. `-Stop` stops the server. Both scripts target Windows PowerShell 5.1. Icon source: `docs/app-icon.svg` (rendered to `app/favicon.ico`, `app/icon.svg`, `app/apple-icon.png`, `public/icon-*.png`); `app/manifest.ts` is the web manifest. Next's .ico decoder needs RGBA PNG entries.

## Conventions and rules

- Before building or changing UI, read DESIGN.md (the user's design rules, with their reasons).

- Countdown math lives only in `lib/dates.ts` and is unit-tested, including precision fallbacks, past dates, DST boundaries and the 0-second edge.
- Date-only releases (no time) count down to **00:00 local time** on that day.
- The UI never shows a precise countdown for a non-exact date.
- Handle API failures gracefully: show cached data with a "couldn't refresh" note instead of a broken page.
- Only `lib/server/*` calls TMDB/RAWG/IGDB. Client components call `/api/*` only, via `lib/api-client.ts`.
- Keep normalizers pure (no fetch, no `Date.now()`: pass `today`/`now` in) so they stay testable.
- Keep components small; client components only where interactivity is needed.
- There is one accent color. Media types are distinguished by glyph (`TypeIcon`), not by color. Errors use the accent red with bold weight (there is no separate error color).
- Motion: progress indicators (the hero's gold seam) stay static; everything else may move, continuously included (DESIGN.md › Motion). All motion is disabled or reduced to a still state under `prefers-reduced-motion` (the scene then draws one still frame). Pieces: the hero opens once like a curtain (`.hero-block` clip-path keyframes); `.rise`; clock digits roll (`RollingDigit` + `.digit-in/.digit-out`); posters lean toward the pointer (`Tilt`, fine pointers only); segmented controls slide their highlight (`SlideHighlight`: a clipped, inert copy of the options); the theme icon turns in on switch. Curves: `--ease-out`, `--ease-in-out` in globals.css.
- **Plain words** (DESIGN.md › Ease of use): the pages are called "My list" (`/`) and "Coming soon" (`/discover`); the code still says watchlist, Discover and pin. Stored `releaseLabel`s stay as the normalizers write them; `plainLabel(label, region)` rewords them on display and names a country only when it isn't the viewer's.
- **Changing the list** goes through `components/list-events.ts` (`addTitle`, `removeTitle`, `showFirst`): it calls the API, fires `list-change` (Watchlist, Discover and `DetailsHost` listen) and shows a message in `NoticeBar` with Undo or "Show me". `NoticeBar` renders inside the open dialog, if any, because a modal covers the page. Undo restores the exact item (tags, date added, pin) from the last 50 removals in the server's memory.
- **Dialogs** (details, Help, Settings) use `useDialog`: opening adds a history entry, so Back closes them.
- **Year strip** (`YearAhead.tsx`, sticky): the next 12 months (`monthsAhead()`), one tick per title (the hero's in gold) and the number of titles, plus Later / No date / Out now counts. A click jumps to that period; the active month is the last row that reached the upper part of the screen, and when several periods start on one row the clicked one wins.
- **The wall**: the watchlist is one continuous grid (`WALL` in `Watchlist.tsx`: 2/3/4/5/6 columns) in date order. Periods come from `periodOf()` in `lib/dates.ts` (this week, then months, quarters, years, no date, out now); the first tile of a period carries its heading on the `.rail`.
- **Details panel** (`DetailsPanel.tsx`): clicking a poster or title (watchlist tiles, the hero, Discover) calls `openDetails(target)`, a window event picked up by `DetailsHost` in the layout, a native modal `<dialog>`. Data from `/api/details`: TMDB `append_to_response=videos,credits|aggregate_credits,watch/providers` (cached 12h apart from the refresh call), RAWG game + `/movies` + `/stores`. Trailer = newest official YouTube Trailer, else Teaser, else Clip (`pickTmdbTrailer`); shown as a thumbnail and loaded as a youtube-nocookie iframe only on play. Games: RAWG clips (rare for upcoming games), else a YouTube search link. Watch providers are for the chosen region and must credit JustWatch.
- **Search details** (`SearchDetails.tsx`): clicking a search result shows its details under the search bar, in place of the results (kept mounted, hidden). Its date is the watchlist's (saved item, else `release` from `/api/details?release=1`), never the search's, so it can't change after Add. Esc or Back returns to the clicked result (scroll + focus), a second Esc clears the search; typing or switching type closes it. "Full details" opens the panel. Design: `docs/superpowers/specs/2026-12-30-search-details-design.md`.
- **Tags**: edited in the details panel and the search details (`TagsEditor`, only for watchlist items; the panel looks up the saved item itself). They save on change. Saves fire the window event `item-updated`, which `Watchlist` applies. Tiles and the hero show the tags (`ItemTags`); the Watchlist has a tag filter row. Suggestions = tags in use + `SUGGESTED_TAGS` (Cinema, Watch with friends, Pre-order).
- **Next Up pick**: `pickHero()` in `lib/dates.ts`: the pinned item (`pinnedKey` in `data/settings.json`, via `lib/server/pin.ts`, sent to the browser in `/api/status`) while it has an exact date still ahead (`canLead`), else the soonest that does. Tiles that can lead get "Put at top" (on mouse hover or focus; on touch it's only in the details panel); the hero shows "You put this at the top" + "Don't keep at top". Removing the pinned title clears the pin; a pin that has passed just falls back.
- **Next Up scene**: the hero block is full width, split along a quadratic Bézier (`WIDE` from 1024px, else `PHONE`, in `NextUpHero.tsx`; clip-path polygon). `Seam` draws the curve: gold up to the share of the wait passed (`waitProgress()`) with a dot at the end. Red gradient above, `HeroScene` below: the title's `backdropUrl` with a slow CSS pan (`.scene-pan`) and a canvas particle effect for its `mood` (embers / snow / rain / stars / magic / dust, picked by `pickMood()` in `lib/mood.ts` from TMDB genres or RAWG genre + tag slugs). The canvas pauses when the tab is hidden or the block is off screen. Inside `.hero-block` the type is always light, in both themes.
- Hero numbers are sized in container units (`@container` + `cqw`) so a 3-digit day count always fits. Don't size them with `vw`.
- Before saying a feature works, run the tests and open the app in the browser to check it.
