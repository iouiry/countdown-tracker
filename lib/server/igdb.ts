import "server-only";
import {
  apicalypseString,
  igdbCoverUrl,
  pickIgdbMatch,
  type CoverQuery,
  type IgdbGame,
} from "../igdb-normalize";
import { HOUR } from "./cache";
import { igdbCreds } from "./env";

/**
 * Game box art from IGDB (Twitch). Optional: without IGDB_CLIENT_ID /
 * IGDB_CLIENT_SECRET, or if IGDB fails, games keep their RAWG art.
 * Limits: 4 requests/second, 8 open requests.
 */
const API = "https://api.igdb.com/v4";
const FIELDS = "fields name,slug,cover.image_id,first_release_date;";
const HIT_TTL = 7 * 24 * HOUR;
const MISS_TTL = 24 * HOUR; // retry sooner: covers appear once a game is announced properly

interface CoverEntry {
  url: string | null;
  expires: number;
}

// On globalThis so dev hot-reloads keep the token and covers.
const g = globalThis as typeof globalThis & {
  __igdbToken?: { token: string; expires: number } | null;
  __igdbCovers?: Map<string, CoverEntry>;
  __igdbQueue?: Promise<unknown>;
};
const covers = (g.__igdbCovers ??= new Map<string, CoverEntry>());

async function appToken(clientId: string, secret: string): Promise<string> {
  const t = g.__igdbToken;
  if (t && t.expires - 60_000 > Date.now()) return t.token;
  const url = new URL("https://id.twitch.tv/oauth2/token");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("client_secret", secret);
  url.searchParams.set("grant_type", "client_credentials");
  const res = await fetch(url, { method: "POST", cache: "no-store" });
  if (!res.ok) throw new Error(`Twitch token request returned ${res.status}. Check IGDB_CLIENT_ID / IGDB_CLIENT_SECRET.`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  g.__igdbToken = { token: body.access_token, expires: Date.now() + body.expires_in * 1000 };
  return body.access_token;
}

/** Runs IGDB calls one at a time, 260ms apart, to stay under 4 requests/second. */
function queued<T>(fn: () => Promise<T>): Promise<T> {
  const run = (g.__igdbQueue ?? Promise.resolve()).then(fn, fn);
  g.__igdbQueue = run.then(
    () => new Promise((r) => setTimeout(r, 260)),
    () => new Promise((r) => setTimeout(r, 260)),
  );
  return run;
}

async function igdbGames(body: string): Promise<IgdbGame[]> {
  const creds = igdbCreds();
  if (!creds) return [];
  const send = async () => {
    const token = await appToken(creds.clientId, creds.secret);
    return fetch(`${API}/games`, {
      method: "POST",
      headers: { "Client-ID": creds.clientId, Authorization: `Bearer ${token}`, Accept: "application/json" },
      body,
      cache: "no-store",
    });
  };
  let res = await queued(send);
  if (res.status === 401) {
    g.__igdbToken = null; // token expired or revoked: get a new one once
    res = await queued(send);
  }
  if (!res.ok) throw new Error(`IGDB returned ${res.status}: ${await res.text().catch(() => "")}`.slice(0, 300));
  return (await res.json()) as IgdbGame[];
}

const cacheKey = (q: CoverQuery) => q.slug || `name:${q.name.toLowerCase()}`;

/**
 * Box-art URLs keyed by `cacheKey`. One batched slug lookup for all games;
 * with `searchByName`, games whose slug didn't match also get a name search
 * (one request each, so only for single-game detail fetches).
 * Never throws: a failure just means no IGDB cover.
 */
async function lookupCovers(queries: CoverQuery[], searchByName: boolean): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  if (!igdbCreds()) return out;
  const now = Date.now();
  const todo: CoverQuery[] = [];
  for (const q of queries) {
    const hit = covers.get(cacheKey(q));
    if (hit && hit.expires > now) out.set(cacheKey(q), hit.url);
    else todo.push(q);
  }
  if (!todo.length) return out;

  const remember = (q: CoverQuery, match: IgdbGame | null) => {
    const url = match?.cover?.image_id ? igdbCoverUrl(match.cover.image_id) : null;
    covers.set(cacheKey(q), { url, expires: Date.now() + (url ? HIT_TTL : MISS_TTL) });
    out.set(cacheKey(q), url);
  };

  try {
    const slugs = todo.filter((q) => q.slug);
    const bySlug = slugs.length
      ? await igdbGames(
          `${FIELDS} where ${slugs.map((q) => `slug = ${apicalypseString(q.slug)}`).join(" | ")}; limit ${slugs.length + 10};`,
        )
      : [];
    for (const q of todo) {
      const match = pickIgdbMatch(bySlug, q);
      if (match || !searchByName) remember(q, match);
      else remember(q, pickIgdbMatch(await igdbGames(`search ${apicalypseString(q.name)}; ${FIELDS} limit 20;`), q));
    }
  } catch (e) {
    console.warn(`[igdb] cover lookup failed, keeping RAWG art. ${e instanceof Error ? e.message : e}`);
  }
  return out;
}

/** Replace `posterUrl` with IGDB box art where a match is found. */
export async function withIgdbCovers<T extends { posterUrl: string | null }>(
  items: { item: T; query: CoverQuery }[],
  searchByName = false,
): Promise<T[]> {
  const found = await lookupCovers(
    items.map((i) => i.query),
    searchByName,
  );
  return items.map(({ item, query }) => {
    const url = found.get(cacheKey(query));
    return url ? { ...item, posterUrl: url } : item;
  });
}
