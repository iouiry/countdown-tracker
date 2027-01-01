import type { RefreshResult } from "./server/items";
import type { ItemDetails, KeyStatus, MediaType, ReleaseItem, SearchResult, SourceError } from "./types";

/** Browser-side helpers. Components only ever talk to /api/*. */

export class ApiError extends Error {
  constructor(
    message: string,
    public kind?: SourceError["kind"],
  ) {
    super(message);
  }
}

async function call<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, init);
  const json = (await res.json().catch(() => null)) as
    | (T & { error?: { message?: string; kind?: SourceError["kind"] } })
    | null;
  if (!res.ok) {
    throw new ApiError(json?.error?.message ?? `Request failed (${res.status})`, json?.error?.kind);
  }
  return json as T;
}

const jsonBody = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  status: () => call<KeyStatus>("/api/status"),

  watchlist: async () => (await call<{ items: ReleaseItem[] }>("/api/watchlist")).items,

  add: async (type: MediaType, sourceId: string) =>
    (await call<{ item: ReleaseItem }>("/api/watchlist", jsonBody({ type, sourceId }))).item,

  remove: async (key: string) =>
    (await call<{ items: ReleaseItem[] }>(`/api/watchlist?key=${encodeURIComponent(key)}`, { method: "DELETE" }))
      .items,

  /** Undo a removal: the title comes back as it was (tags, and its place at the top). */
  restore: (key: string) =>
    call<{ items: ReleaseItem[]; pinnedKey: string | null }>("/api/watchlist", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    }),

  /** Save your tags on a watchlist item; returns the updated item. */
  setTags: async (key: string, tags: string[]) =>
    (
      await call<{ item: ReleaseItem }>("/api/watchlist", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, tags }),
      })
    ).item,

  refresh: (force: boolean) => call<RefreshResult>("/api/refresh", jsonBody({ force })),

  search: (q: string, type: "all" | MediaType, signal?: AbortSignal) =>
    call<{ results: SearchResult[]; errors: SourceError[] }>(
      `/api/search?q=${encodeURIComponent(q)}&type=${type}`,
      { signal },
    ),

  /** `worldwide`: no local dates for the chosen country, so these are worldwide releases. */
  discover: (type: MediaType, page = 1, worldwide = false) =>
    call<{ results: SearchResult[]; hasMore: boolean; worldwide?: boolean }>(
      `/api/discover?type=${type}&page=${page}${worldwide ? "&worldwide=1" : ""}`,
    ),

  /** Trailer, credits, where to watch: for the details panel. */
  details: async (key: string) =>
    (await call<{ details: ItemDetails }>(`/api/details?key=${encodeURIComponent(key)}`)).details,

  /** The same, plus the title as the watchlist would save it (its date); null = couldn't be checked. */
  detailsWithRelease: (key: string) =>
    call<{ details: ItemDetails; release: ReleaseItem | null }>(`/api/details?key=${encodeURIComponent(key)}&release=1`),

  /** Pin a title to the Next Up block; null unpins (back to the soonest). */
  setPin: (key: string | null) => call<{ pinnedKey: string | null }>("/api/pin", jsonBody({ key })),

  setRegion: (region: string) =>
    call<RefreshResult & { region: string }>("/api/region", jsonBody({ region })),
};

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));
