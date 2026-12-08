import type { ItemDetails, Trailer, WatchOptions, WatchProvider } from "./types";
import { itemKey } from "./types";

/**
 * Raw API shapes -> ItemDetails for the details panel. Pure (no fetch, no
 * clock) so it is unit-tested; lib/server/details.ts does the fetching.
 */

// ---------- TMDB ----------

export interface TmdbVideo {
  site: string; // "YouTube" | "Vimeo"
  type: string; // "Trailer" | "Teaser" | "Clip" | "Featurette" | ...
  key: string;
  name: string;
  official?: boolean;
  published_at?: string;
}

interface TmdbPerson {
  name: string;
  profile_path?: string | null;
  character?: string;
  roles?: { character?: string }[]; // TV aggregate_credits
  job?: string;
  order?: number;
}

interface TmdbProviders {
  link?: string;
  flatrate?: { provider_name: string; logo_path?: string | null; display_priority?: number }[];
  free?: TmdbProviders["flatrate"];
  ads?: TmdbProviders["flatrate"];
  rent?: TmdbProviders["flatrate"];
  buy?: TmdbProviders["flatrate"];
}

export interface TmdbDetailsResponse {
  id: number;
  title?: string; // movie
  name?: string; // tv
  tagline?: string | null;
  overview?: string | null;
  genres?: { name: string }[];
  runtime?: number | null; // movie
  episode_run_time?: number[]; // tv
  homepage?: string | null;
  created_by?: { name: string }[];
  networks?: { name: string }[];
  videos?: { results: TmdbVideo[] };
  credits?: { cast?: TmdbPerson[]; crew?: TmdbPerson[] }; // movie
  aggregate_credits?: { cast?: TmdbPerson[] }; // tv
  "watch/providers"?: { results?: Record<string, TmdbProviders> };
}

const TMDB_IMG = "https://image.tmdb.org/t/p";
const tmdbImg = (size: string, path?: string | null) => (path ? `${TMDB_IMG}/${size}${path}` : null);

const TYPE_RANK: Record<string, number> = { Trailer: 0, Teaser: 1, Clip: 2 };

/**
 * The video to play: YouTube only (embeddable), official trailers first,
 * then teasers, then clips; the newest within each. Featurettes and
 * behind-the-scenes are skipped.
 */
export function pickTmdbTrailer(videos: readonly TmdbVideo[]): Trailer | null {
  const best = videos
    .filter((v) => v.site === "YouTube" && v.key && v.type in TYPE_RANK)
    .sort(
      (a, b) =>
        TYPE_RANK[a.type] - TYPE_RANK[b.type] ||
        Number(b.official ?? false) - Number(a.official ?? false) ||
        (b.published_at ?? "").localeCompare(a.published_at ?? ""),
    )[0];
  return best ? { kind: "youtube", youtubeKey: best.key, name: best.name } : null;
}

function providers(list: TmdbProviders["flatrate"]): WatchProvider[] {
  return [...(list ?? [])]
    .sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99))
    .map((p) => ({ name: p.provider_name, logoUrl: tmdbImg("w92", p.logo_path) }));
}

/** Watch options for one country; null when TMDB lists none there. */
export function watchOptions(results: Record<string, TmdbProviders> | undefined, region: string): WatchOptions | null {
  const r = results?.[region];
  if (!r) return null;
  const options: WatchOptions = {
    region,
    link: r.link ?? null,
    stream: providers(r.flatrate),
    free: providers([...(r.free ?? []), ...(r.ads ?? [])]),
    rent: providers(r.rent),
    buy: providers(r.buy),
  };
  const any = options.stream.length + options.free.length + options.rent.length + options.buy.length;
  return any ? options : null;
}

export const youtubeSearchUrl = (title: string, kind: "movie" | "tv" | "game") =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${kind === "game" ? "game" : ""} trailer`.replace(/\s+/g, " "))}`;

export function normalizeTmdbDetails(r: TmdbDetailsResponse, type: "movie" | "tv", region: string): ItemDetails {
  const title = (type === "movie" ? r.title : r.name) ?? "Untitled";
  const directors = (r.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name);
  const creators = (r.created_by ?? []).map((c) => c.name);
  const credits = [
    ...(directors.length ? [{ label: "Directed by", names: directors }] : []),
    ...(creators.length ? [{ label: "Created by", names: creators }] : []),
  ];
  const episode = r.episode_run_time?.find((n) => n > 0) ?? null;
  return {
    key: itemKey(type, "tmdb", r.id),
    type,
    title,
    tagline: r.tagline?.trim() || null,
    overview: r.overview?.trim() || null,
    genres: (r.genres ?? []).map((g) => g.name),
    runtimeMinutes: (type === "movie" ? r.runtime : episode) || null,
    credits,
    cast: ((type === "movie" ? r.credits?.cast : r.aggregate_credits?.cast) ?? [])
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .slice(0, 8)
      .map((p) => ({
        name: p.name,
        character: (p.character ?? p.roles?.[0]?.character)?.trim() || null,
        photoUrl: tmdbImg("w185", p.profile_path),
      })),
    trailer: pickTmdbTrailer(r.videos?.results ?? []),
    trailerSearchUrl: youtubeSearchUrl(title, type),
    watch: watchOptions(r["watch/providers"]?.results, region),
    region,
    networks: (r.networks ?? []).map((n) => n.name),
    stores: [],
    homepage: r.homepage || null,
    sourceUrl: `https://www.themoviedb.org/${type}/${r.id}`,
  };
}

// ---------- RAWG ----------

export interface RawgDetailsGame {
  id: number;
  slug?: string;
  name: string;
  description_raw?: string;
  genres?: { name: string }[] | null;
  developers?: { name: string }[] | null;
  publishers?: { name: string }[] | null;
  website?: string | null;
  stores?: { store: { id: number; name: string; domain?: string } }[] | null;
}

export interface RawgMovie {
  name: string;
  preview?: string | null;
  data?: { "480"?: string; max?: string };
}

export interface RawgStoreLink {
  store_id: number;
  url: string;
}

export function normalizeRawgDetails(
  g: RawgDetailsGame,
  movies: readonly RawgMovie[],
  storeLinks: readonly RawgStoreLink[],
): ItemDetails {
  const names = (list?: { name: string }[] | null) => (list ?? []).map((x) => x.name);
  const developers = names(g.developers);
  const publishers = names(g.publishers).filter((p) => !developers.includes(p));
  const clip = movies.find((m) => m.data?.max || m.data?.["480"]);
  const stores = (g.stores ?? []).flatMap(({ store }) => {
    const url = storeLinks.find((l) => l.store_id === store.id && l.url)?.url ?? (store.domain ? `https://${store.domain}` : null);
    return url ? [{ name: store.name, url }] : [];
  });
  return {
    key: itemKey("game", "rawg", g.id),
    type: "game",
    title: g.name,
    tagline: null,
    overview: g.description_raw?.replace(/\s+\n/g, "\n").trim() || null,
    genres: names(g.genres),
    runtimeMinutes: null,
    credits: [
      ...(developers.length ? [{ label: "Developer", names: developers }] : []),
      ...(publishers.length ? [{ label: "Publisher", names: publishers }] : []),
    ],
    cast: [],
    trailer: clip
      ? { kind: "file", url: (clip.data?.max ?? clip.data?.["480"])!, posterUrl: clip.preview ?? null, name: clip.name }
      : null,
    trailerSearchUrl: youtubeSearchUrl(g.name, "game"),
    watch: null,
    region: null,
    networks: [],
    stores,
    homepage: g.website || null,
    sourceUrl: `https://rawg.io/games/${g.slug ?? g.id}`,
  };
}
